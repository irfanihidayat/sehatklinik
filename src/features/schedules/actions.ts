"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAudit } from "@/server/audit";
import { TAGS } from "@/features/public/cache-tags";
import type { FormState } from "@/features/auth/form-state";
import { exceptionSchema, idSchema, scheduleSchema } from "@/features/catalog/schemas";
import { DAY_NAMES, formatTime } from "@/lib/format";
import { findOverlap, todayInClinic } from "./logic";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const failed = (message = "Gagal menyimpan. Coba lagi."): FormState => ({ status: "error", message });
const invalid = (error: z.ZodError, values: Record<string, string>): FormState => ({
  status: "error",
  message: "Periksa kembali isian Anda.",
  fieldErrors: z.flattenError(error).fieldErrors as FormState["fieldErrors"],
  values,
});

// ---------------------------------------------------------------------------
// Jadwal mingguan
// ---------------------------------------------------------------------------
export async function addSchedule(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const doctorId = idSchema.safeParse(str(fd, "doctorId"));
  if (!doctorId.success) return failed("Dokter tidak valid.");
  const values = {
    dayOfWeek: str(fd, "dayOfWeek"),
    startTime: str(fd, "startTime"),
    endTime: str(fd, "endTime"),
    slotIntervalMinutes: str(fd, "slotIntervalMinutes"),
    effectiveFrom: str(fd, "effectiveFrom"),
    effectiveUntil: str(fd, "effectiveUntil"),
  };
  const parsed = scheduleSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const v = parsed.data;

  const row = {
    doctor_id: doctorId.data,
    day_of_week: v.dayOfWeek,
    start_time: v.startTime,
    end_time: v.endTime,
    slot_interval_minutes: v.slotIntervalMinutes,
    effective_from: v.effectiveFrom,
    effective_until: v.effectiveUntil,
    is_active: true,
  };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("doctor_schedules")
    .select("id, day_of_week, start_time, end_time, is_active, effective_from, effective_until")
    .eq("doctor_id", doctorId.data);
  const clash = findOverlap(row, existing ?? []);
  if (clash) {
    return {
      status: "error",
      message: `Bentrok dengan jadwal ${DAY_NAMES[clash.day_of_week]} ${formatTime(clash.start_time)}–${formatTime(clash.end_time)}.`,
      values,
    };
  }

  const { data, error } = await supabase.from("doctor_schedules").insert(row).select("id").single();
  if (error) {
    // Exclusion constraint di DB tetap menjadi penjaga terakhir (mis. request bersamaan).
    if (error.code === "23P01") return { status: "error", message: "Jadwal bentrok dengan jadwal lain dokter ini.", values };
    return failed();
  }
  await writeAudit({ actorId: actor.id, action: "schedule.create", entityType: "doctor_schedules", entityId: data.id, after: row });
  updateTag(TAGS.doctors);
  return { status: "success", message: "Jadwal ditambahkan." };
}

export async function setScheduleActive(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = idSchema.safeParse(str(fd, "id"));
  if (!id.success) return failed("Permintaan tidak valid.");
  const isActive = str(fd, "isActive") === "true";
  const supabase = await createClient();
  const { error } = await supabase.from("doctor_schedules").update({ is_active: isActive }).eq("id", id.data);
  if (error) {
    if (error.code === "23P01") return failed("Tidak dapat mengaktifkan: bentrok dengan jadwal aktif lain.");
    return failed();
  }
  await writeAudit({ actorId: actor.id, action: isActive ? "schedule.activate" : "schedule.deactivate", entityType: "doctor_schedules", entityId: id.data });
  updateTag(TAGS.doctors);
  return { status: "success", message: isActive ? "Jadwal diaktifkan." : "Jadwal dinonaktifkan." };
}

export async function deleteSchedule(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = idSchema.safeParse(str(fd, "id"));
  if (!id.success) return failed("Permintaan tidak valid.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("doctor_schedules").delete().eq("id", id.data).select("*").maybeSingle();
  if (error || !data) return failed("Gagal menghapus jadwal.");
  await writeAudit({ actorId: actor.id, action: "schedule.delete", entityType: "doctor_schedules", entityId: id.data, before: data });
  updateTag(TAGS.doctors);
  return { status: "success", message: "Jadwal dihapus. Booking yang sudah ada tidak berubah." };
}

// ---------------------------------------------------------------------------
// Pengecualian / hari libur
// ---------------------------------------------------------------------------
export async function addException(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const rawDoctor = str(fd, "doctorId");
  const doctorId = rawDoctor ? idSchema.safeParse(rawDoctor) : null;
  if (doctorId && !doctorId.success) return failed("Dokter tidak valid.");

  const values = {
    date: str(fd, "date"),
    kind: str(fd, "kind"),
    startTime: str(fd, "startTime"),
    endTime: str(fd, "endTime"),
    reason: str(fd, "reason"),
  };
  const parsed = exceptionSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const v = parsed.data;
  if (v.date < todayInClinic()) return { status: "error", fieldErrors: { date: ["Tanggal sudah lewat."] }, values };

  const withHours = v.kind !== "CLOSED_ALL_DAY";
  const row = {
    doctor_id: doctorId?.data ?? null,
    exception_date: v.date,
    start_time: withHours ? v.startTime : null,
    end_time: withHours ? v.endTime : null,
    is_closed: v.kind !== "SPECIAL_HOURS",
    reason: v.reason,
    created_by: actor.id,
  };

  const supabase = await createClient();
  const { data, error } = await supabase.from("schedule_exceptions").insert(row).select("id").single();
  if (error) {
    if (error.code === "23505") return { status: "error", message: "Pengecualian yang sama sudah ada.", values };
    return failed();
  }
  await writeAudit({ actorId: actor.id, action: "schedule_exception.create", entityType: "schedule_exceptions", entityId: data.id, after: row });
  updateTag(TAGS.doctors);

  // Peringatan konflik: booking aktif yang terdampak TIDAK dibatalkan otomatis.
  // Untuk jam praktik khusus, booking di luar rentang baru juga terdampak → hitung sepanjang hari.
  const closesHours = v.kind === "CLOSED_HOURS";
  const { data: affected } = await supabase.rpc("count_active_bookings_on", {
    p_doctor_id: row.doctor_id ?? undefined,
    p_date: v.date,
    p_start: closesHours ? v.startTime : undefined,
    p_end: closesHours ? v.endTime : undefined,
  });
  const count = affected ?? 0;
  return {
    status: "success",
    message:
      count > 0
        ? `Pengecualian disimpan. Perhatian: ${count} booking aktif berada pada tanggal tersebut dan perlu ditindaklanjuti (tidak dibatalkan otomatis).`
        : "Pengecualian disimpan.",
  };
}

export async function deleteException(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = idSchema.safeParse(str(fd, "id"));
  if (!id.success) return failed("Permintaan tidak valid.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("schedule_exceptions").delete().eq("id", id.data).select("*").maybeSingle();
  if (error || !data) return failed("Gagal menghapus pengecualian.");
  await writeAudit({ actorId: actor.id, action: "schedule_exception.delete", entityType: "schedule_exceptions", entityId: id.data, before: data });
  updateTag(TAGS.doctors);
  return { status: "success", message: "Pengecualian dihapus." };
}
