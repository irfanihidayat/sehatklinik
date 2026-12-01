"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { writeAudit } from "@/server/audit";
import { createSnapTransaction } from "@/server/integrations/payment/midtrans";
import { syncPaymentFromGateway } from "@/server/payments";
import { kickOutbox } from "@/server/notifications";
import { rateLimit, TOO_MANY } from "@/server/rate-limit";
import { bookingErrorMessage } from "@/features/bookings/errors";
import type { FormState } from "@/features/auth/form-state";

const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

export type StartPaymentResult = { ok: true; token: string; redirectUrl: string } | { ok: false; message: string };

/**
 * Buat (atau pakai ulang) Snap token untuk booking milik pasien.
 * Nominal & order ID berasal dari database (prepare_payment), bukan dari browser.
 */
export async function startPayment(bookingId: string): Promise<StartPaymentResult> {
  const actor = await requireRole(["PATIENT"]);
  if (!(await rateLimit("paymentUser", actor.id))) return { ok: false, message: TOO_MANY };
  if (!z.uuid().safeParse(bookingId).success) return { ok: false, message: bookingErrorMessage("BOOKING_NOT_FOUND") };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("prepare_payment", { p_booking_id: bookingId });
  if (error || !data?.[0]) {
    if (error?.message === "ALREADY_PAID") return { ok: false, message: "Pembayaran sudah diterima." };
    return { ok: false, message: bookingErrorMessage(error?.message) };
  }
  const p = data[0];
  if (p.existing_token && p.existing_redirect_url) return { ok: true, token: p.existing_token, redirectUrl: p.existing_redirect_url };

  const minutesLeft = p.expires_at ? (new Date(p.expires_at).getTime() - Date.now()) / 60e3 : 30;
  if (minutesLeft < 1) return { ok: false, message: bookingErrorMessage("INVALID_STATUS") };

  const snap = await createSnapTransaction({
    orderId: p.order_id,
    amount: Number(p.amount),
    itemName: p.item_name,
    customer: { name: p.customer_name, phone: p.customer_phone, email: p.customer_email },
    expiryMinutes: minutesLeft,
    finishUrl: `${appUrl()}/patient/bookings/${bookingId}?bayar=selesai`,
  });
  if (!snap.ok) {
    console.error("[payment] gagal membuat transaksi Snap", { orderId: p.order_id, error: snap.error });
    return { ok: false, message: "Gagal menyiapkan pembayaran. Silakan coba lagi." };
  }
  // Disimpan via service role (payments tidak memiliki policy UPDATE untuk client).
  await createAdminClient().from("payments").update({ snap_token: snap.token, snap_redirect_url: snap.redirectUrl }).eq("id", p.payment_id);
  kickOutbox(); // instruksi pembayaran (diantrekan trigger saat snap_token tersimpan)
  return { ok: true, token: snap.token, redirectUrl: snap.redirectUrl };
}

/**
 * Cek status ke Midtrans setelah pasien kembali dari halaman pembayaran.
 * Query string redirect diabaikan; hanya Get Status API (server-ke-server) yang dipakai.
 */
export async function syncBookingPayment(bookingId: string): Promise<{ changed: boolean }> {
  const profile = await requireRole(["PATIENT", "ADMIN", "RECEPTIONIST"]);
  if (!z.uuid().safeParse(bookingId).success) return { changed: false };
  const supabase = await createClient(); // RLS: hanya booking yang boleh dilihat pemanggil
  const { data } = await supabase
    .from("payments")
    .select("gateway_order_id, status, gateway")
    .eq("booking_id", bookingId)
    .eq("gateway", "midtrans")
    .in("status", ["UNPAID", "PENDING"]);
  let changed = false;
  for (const pay of data ?? []) {
    try {
      const r = await syncPaymentFromGateway(pay.gateway_order_id, "status_sync");
      if (r.startsWith("APPLIED_") || r === "PAID_BOOKING_CLOSED") changed = true;
    } catch (e) {
      console.error("[payment] sync gagal", { orderId: pay.gateway_order_id, actor: profile.id, error: (e as Error).message });
    }
  }
  if (changed) {
    kickOutbox();
    refresh();
  }
  return { changed };
}

/** Refund manual oleh ADMIN: dicatat sebagai proses manual (bukan klaim refund gateway otomatis). */
export async function recordManualRefund(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const parsed = z.object({
    paymentId: z.uuid(),
    amount: z.coerce.number().int("Nominal tanpa desimal.").positive("Nominal harus lebih dari 0."),
    note: z.string().trim().min(5, "Jelaskan proses refund (min. 5 karakter).").max(300),
  }).safeParse({ paymentId: fd.get("paymentId"), amount: fd.get("amount"), note: fd.get("note") });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_manual_refund", {
    p_payment_id: parsed.data.paymentId,
    p_amount: parsed.data.amount,
    p_note: parsed.data.note,
  });
  if (error) {
    const msg: Record<string, string> = {
      REFUND_AMOUNT_INVALID: "Nominal refund melebihi sisa pembayaran.",
      INVALID_STATUS: "Pembayaran ini tidak dapat direfund.",
      REASON_REQUIRED: "Catatan refund wajib diisi.",
    };
    return { status: "error", message: msg[error.message] ?? "Gagal mencatat refund." };
  }
  await writeAudit({ actorId: actor.id, action: "payment.manual_refund", entityType: "payments", entityId: parsed.data.paymentId, after: { amount: parsed.data.amount, note: parsed.data.note, status: data } });
  refresh();
  return { status: "success", message: "Refund manual dicatat." };
}

/** Staf mencatat pelunasan pembayaran di klinik (ONSITE). */
export async function recordOnsitePayment(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN", "RECEPTIONIST"]);
  const id = z.uuid().safeParse(fd.get("paymentId"));
  if (!id.success) return { status: "error", message: "Permintaan tidak valid." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_onsite_payment", { p_payment_id: id.data });
  if (error) {
    return { status: "error", message: error.message === "INVALID_STATUS" ? "Pembayaran ini tidak dapat dicatat lunas (bukan bayar di klinik, sudah lunas, atau booking tidak aktif)." : "Gagal mencatat pembayaran." };
  }
  await writeAudit({ actorId: actor.id, action: "payment.onsite_paid", entityType: "payments", entityId: id.data });
  kickOutbox();
  refresh();
  return { status: "success", message: "Pembayaran di klinik dicatat lunas." };
}
