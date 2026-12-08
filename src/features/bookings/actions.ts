"use server";

import { redirect } from "next/navigation";
import { localizePath } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/request";
import { refresh } from "next/cache";
import { z } from "zod";
import { getSessionProfile, requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAudit } from "@/server/audit";
import { kickOutbox } from "@/server/notifications";
import { rateLimit, TOO_MANY } from "@/server/rate-limit";
import type { FormState } from "@/features/auth/form-state";
import { bookingErrorMessage } from "./errors";
import { cancelSchema, createBookingSchema, patientProfileSchema, rescheduleSchema, transitionSchema } from "./schemas";

/*
 * Server action booking. Semua keputusan bisnis (slot, harga, nominal, hak akses, transisi)
 * dibuat oleh fungsi SQL atomik; action hanya memvalidasi bentuk input dan memetakan error.
 */

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const fail = (message: string): FormState => ({ status: "error", message });

function invalid(error: z.ZodError): FormState {
  return {
    status: "error",
    message: "Periksa kembali isian Anda.",
    fieldErrors: z.flattenError(error).fieldErrors as FormState["fieldErrors"],
  };
}

const STAFF = ["ADMIN", "RECEPTIONIST"] as const;

/** Booking oleh pasien yang login (untuk dirinya sendiri). */
export async function createBooking(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireRole(["PATIENT"], "/booking");
  const parsed = createBookingSchema.safeParse({
    serviceId: str(fd, "serviceId"),
    doctorId: str(fd, "doctorId"),
    start: str(fd, "start"),
    paymentOption: str(fd, "paymentOption"),
    notes: str(fd, "notes"),
  });
  if (!parsed.success) return invalid(parsed.error);
  const v = parsed.data;
  if (!(await rateLimit("bookingUser", profile.id))) return fail(TOO_MANY);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_booking", {
    p_service_id: v.serviceId,
    p_doctor_id: v.doctorId,
    p_start: v.start,
    p_payment_option: v.paymentOption,
    p_notes: v.notes || undefined,
  });
  if (error || !data?.[0]) {
    if (!error?.message || !/^[A-Z_]+$/.test(error.message)) {
      console.error("[booking] create gagal", { code: error?.code, actor: profile.id });
    }
    return fail(bookingErrorMessage(error?.message));
  }
  // Notifikasi sudah diantrekan oleh trigger di transaksi yang sama; kirim setelah respons.
  kickOutbox();
  redirect(localizePath(await getRequestLocale(), `/patient/bookings/${data[0].booking_id}?baru=1`));
}

/** Pasien tanpa record pasien (mis. daftar tanpa telepon) melengkapi data minimum. */
export async function completePatientProfile(_prev: FormState, fd: FormData): Promise<FormState> {
  const profile = await requireRole(["PATIENT"], "/booking");
  const values = {
    fullName: str(fd, "fullName"),
    phone: str(fd, "phone"),
    dateOfBirth: str(fd, "dateOfBirth"),
    gender: str(fd, "gender"),
  };
  const parsed = patientProfileSchema.safeParse(values);
  if (!parsed.success) return { ...invalid(parsed.error), values };
  const v = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.from("patients").insert({
    profile_id: profile.id,
    full_name: v.fullName,
    phone: v.phone,
    email: profile.email,
    date_of_birth: v.dateOfBirth,
    gender: v.gender,
  });
  if (error) {
    return fail(error.code === "23505" ? "Data pasien sudah ada. Muat ulang halaman." : "Gagal menyimpan data pasien.");
  }
  refresh();
  return { status: "success", message: "Data pasien tersimpan." };
}

export async function cancelBooking(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await getSessionProfile();
  if (!actor) return fail(bookingErrorMessage("AUTH_REQUIRED"));
  const parsed = cancelSchema.safeParse({ bookingId: str(fd, "bookingId"), reason: str(fd, "reason") });
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cancel_booking", {
    p_booking_id: parsed.data.bookingId,
    p_reason: parsed.data.reason || undefined,
  });
  if (error) return fail(bookingErrorMessage(error.message));

  if (STAFF.includes(actor.role as (typeof STAFF)[number])) {
    await writeAudit({ actorId: actor.id, action: "booking.cancel", entityType: "bookings", entityId: parsed.data.bookingId, after: { reason: parsed.data.reason } });
  }
  kickOutbox();
  refresh();
  const needsRefund = data?.[0]?.needs_refund;
  return {
    status: "success",
    message: needsRefund
      ? "Booking dibatalkan. Pembayaran sudah diterima sebelumnya; refund diproses terpisah oleh klinik."
      : "Booking dibatalkan.",
  };
}

export async function rescheduleBooking(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await getSessionProfile();
  if (!actor) return fail(bookingErrorMessage("AUTH_REQUIRED"));
  const parsed = rescheduleSchema.safeParse({ bookingId: str(fd, "bookingId"), start: str(fd, "start") });
  if (!parsed.success) return fail("Pilih slot waktu baru.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("reschedule_booking", {
    p_booking_id: parsed.data.bookingId,
    p_new_start: parsed.data.start,
  });
  if (error) return fail(bookingErrorMessage(error.message));

  if (STAFF.includes(actor.role as (typeof STAFF)[number])) {
    await writeAudit({ actorId: actor.id, action: "booking.reschedule", entityType: "bookings", entityId: parsed.data.bookingId, after: { start: parsed.data.start } });
  }
  kickOutbox();
  refresh();
  return { status: "success", message: "Jadwal booking berhasil diubah." };
}

/** Transisi operasional (check-in, mulai, selesai, tidak hadir) oleh staf atau dokter yang ditugaskan. */
export async function transitionBooking(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN", "RECEPTIONIST", "DOCTOR"]);
  const parsed = transitionSchema.safeParse({ bookingId: str(fd, "bookingId"), to: str(fd, "to"), reason: str(fd, "reason") });
  if (!parsed.success) return fail("Permintaan tidak valid.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("transition_booking_status", {
    p_booking_id: parsed.data.bookingId,
    p_to: parsed.data.to,
    p_reason: parsed.data.reason || undefined,
  });
  if (error) return fail(bookingErrorMessage(error.message));

  await writeAudit({ actorId: actor.id, action: `booking.${parsed.data.to.toLowerCase()}`, entityType: "bookings", entityId: parsed.data.bookingId });
  refresh();
  return { status: "success", message: "Status booking diperbarui." };
}
