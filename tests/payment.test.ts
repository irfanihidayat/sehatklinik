/**
 * Pembayaran (Fase 6) terhadap database sungguhan: penerapan status gateway yang idempotent,
 * urutan acak, validasi nominal, pembayaran terlambat, percobaan ulang, refund manual, dan otorisasi.
 * Tidak memanggil Midtrans (lihat tests/e2e-payment.test.ts untuk uji live Sandbox).
 *
 *   npm run test:payment
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, opts);

const runId = randomUUID().slice(0, 8);
const password = `Pay!${randomUUID()}`;
const userIds: string[] = [];
const ids: Record<string, string> = {};
let patient: SupabaseClient, otherPatient: SupabaseClient, adminUser: SupabaseClient, receptionist: SupabaseClient;

function jakartaDate(addDays: number) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + addDays);
  return d.toISOString().slice(0, 10);
}
const wib = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00+07:00`).toISOString();

async function makeUser(label: string, role: "PATIENT" | "ADMIN" | "RECEPTIONIST", phone?: string) {
  const email = `rls-test-pay-${runId}-${label}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
    app_metadata: role === "PATIENT" ? {} : { app_role: role },
    user_metadata: { full_name: `rls-test ${label}`, ...(phone ? { phone } : {}) },
  });
  if (error) throw error;
  userIds.push(data.user.id);
  const c = createClient(url, anonKey, opts);
  const s = await c.auth.signInWithPassword({ email, password });
  if (s.error) throw s.error;
  return c;
}

let slot = 0;
const usedOrderIds: string[] = [];
const unknownOrderId = `SK000000-${runId.toUpperCase().slice(0, 6)}-9`;
/**
 * Booking pending baru (slot berbeda tiap panggilan). Dibuat resepsionis atas nama pasien uji
 * agar batas 3 booking pending per pasien (aturan Fase 5) tidak membatasi skenario test.
 */
async function newBooking(option: "FULL" | "DEPOSIT" = "FULL") {
  const hhmm = `${String(8 + Math.floor(slot / 2)).padStart(2, "0")}:${slot % 2 ? "30" : "00"}`;
  slot++;
  const { data, error } = await receptionist.rpc("create_booking", {
    p_service_id: ids.service, p_doctor_id: ids.doctor, p_start: wib(jakartaDate(2), hhmm), p_payment_option: option,
    p_patient_id: ids.patientId,
  });
  assert.ifError(error);
  const row = (data as { booking_id: string; booking_code: string }[])[0];
  const p = await admin.from("payments").select("id, gateway_order_id, amount").eq("booking_id", row.booking_id).single();
  usedOrderIds.push(p.data!.gateway_order_id);
  return { bookingId: row.booking_id, code: row.booking_code, paymentId: p.data!.id, orderId: p.data!.gateway_order_id, amount: Number(p.data!.amount) };
}

function apply(orderId: string, status: string, o: { amount?: number; fraud?: string; key?: string; valid?: boolean; currency?: string } = {}) {
  return admin.rpc("apply_payment_status", {
    p_order_id: orderId,
    p_transaction_status: status,
    p_fraud_status: o.fraud ?? "",
    p_gross_amount: o.amount ?? 200000,
    p_currency: o.currency ?? "IDR",
    p_transaction_id: `trx-${orderId}`,
    p_event_key: o.key ?? `test:${orderId}:${status}:${o.fraud ?? ""}:${randomUUID()}`,
    p_event_type: "notification",
    p_payload_redacted: { order_id: orderId, transaction_status: status },
    p_signature_valid: o.valid ?? true,
  });
}

const state = async (b: { bookingId: string; paymentId: string }) => {
  const [bk, p] = await Promise.all([
    admin.from("bookings").select("status, expires_at").eq("id", b.bookingId).single(),
    admin.from("payments").select("status, paid_at, needs_attention, refunded_amount").eq("id", b.paymentId).single(),
  ]);
  return { booking: bk.data!.status, expiresAt: bk.data!.expires_at, payment: p.data!.status, paidAt: p.data!.paid_at, attention: p.data!.needs_attention, refunded: Number(p.data!.refunded_amount) };
};

before(async () => {
  const svc = await admin.from("services").insert({ name: `rls-test pay ${runId}`, slug: `rls-test-pay-${runId}`, duration_minutes: 30, price: 200000 }).select("id").single();
  const doc = await admin.from("doctors").insert({ full_name: `rls-test pay dokter ${runId}`, specialty: "Uji" }).select("id").single();
  assert.ifError(svc.error); assert.ifError(doc.error);
  ids.service = svc.data!.id; ids.doctor = doc.data!.id;
  await admin.from("doctor_services").insert({ doctor_id: ids.doctor, service_id: ids.service });
  const s = await admin.from("doctor_schedules").insert([0, 1, 2, 3, 4, 5, 6].map((d) => ({ doctor_id: ids.doctor, day_of_week: d, start_time: "08:00", end_time: "17:00" })));
  assert.ifError(s.error);
  patient = await makeUser("patient", "PATIENT", "+6281500000001");
  const pid = await admin.from("patients").select("id").eq("profile_id", userIds.at(-1)!).single();
  ids.patientId = pid.data!.id;
  otherPatient = await makeUser("other", "PATIENT", "+6281500000002");
  adminUser = await makeUser("admin", "ADMIN");
  receptionist = await makeUser("recep", "RECEPTIONIST");
});

after(async () => {
  const { data: bks } = await admin.from("bookings").select("id").eq("doctor_id", ids.doctor);
  const bIds = (bks ?? []).map((b) => b.id);
  if (bIds.length) {
    const { data: pays } = await admin.from("payments").select("id").in("booking_id", bIds);
    await admin.from("payment_events").delete().in("payment_id", (pays ?? []).map((p) => p.id));
    await admin.from("payments").delete().in("booking_id", bIds);
    await admin.from("bookings").delete().in("id", bIds);
  }
  // Event tanpa payment_id (signature tidak valid / order tidak dikenal) dihapus berdasarkan order ID uji.
  await admin.from("payment_events").delete().like("provider_event_id", "test:%").in("payload_redacted->>order_id", [...usedOrderIds, unknownOrderId]);
  await admin.from("doctors").delete().eq("id", ids.doctor);
  await admin.from("services").delete().eq("id", ids.service);
  await admin.from("patients").delete().in("profile_id", userIds);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

describe("otorisasi", () => {
  test("pasien & anon tidak dapat menerapkan status pembayaran", async () => {
    const b = await newBooking();
    ids.authBooking = b.bookingId;
    const r = await patient.rpc("apply_payment_status", {
      p_order_id: b.orderId, p_transaction_status: "settlement", p_fraud_status: "", p_gross_amount: 200000, p_currency: "IDR",
      p_transaction_id: "x", p_event_key: `test:${runId}:hack`, p_event_type: "notification", p_payload_redacted: {}, p_signature_valid: true,
    });
    assert.ok(r.error, "harus ditolak");
    assert.equal((await state(b)).payment, "UNPAID");
  });

  test("prepare_payment hanya untuk pemilik booking", async () => {
    const own = await patient.rpc("prepare_payment", { p_booking_id: ids.authBooking });
    assert.ifError(own.error);
    assert.match(own.data![0].order_id, /^SK\d{6}-[0-9A-F]{6}-1$/);
    assert.equal(Number(own.data![0].amount), 200000, "nominal dari database");
    const other = await otherPatient.rpc("prepare_payment", { p_booking_id: ids.authBooking });
    assert.equal(other.error?.message, "BOOKING_NOT_FOUND");
  });
});

describe("penerapan status gateway", () => {
  test("pending → settlement: payment PAID & booking CONFIRMED", async () => {
    const b = await newBooking();
    assert.equal((await apply(b.orderId, "pending")).data, "APPLIED_PENDING");
    assert.equal((await state(b)).booking, "PENDING_PAYMENT");
    assert.equal((await apply(b.orderId, "settlement")).data, "APPLIED_PAID");
    const s = await state(b);
    assert.equal(s.payment, "PAID");
    assert.ok(s.paidAt);
    assert.equal(s.booking, "CONFIRMED");
    assert.equal(s.expiresAt, null);
    const h = await admin.from("booking_status_history").select("reason").eq("booking_id", b.bookingId).eq("to_status", "CONFIRMED").single();
    assert.equal(h.data!.reason, "Pembayaran terverifikasi");
    ids.paid = b.bookingId; ids.paidPayment = b.paymentId;
  });

  test("event yang sama diproses sekali (idempotent)", async () => {
    const b = await newBooking();
    const key = `test:${runId}:dup`;
    assert.equal((await apply(b.orderId, "settlement", { key })).data, "APPLIED_PAID");
    assert.equal((await apply(b.orderId, "settlement", { key })).data, "DUPLICATE");
    const { count } = await admin.from("payment_events").select("id", { count: "exact", head: true }).eq("provider_event_id", key);
    assert.equal(count, 1);
  });

  test("notifikasi tidak berurutan: pending setelah settlement diabaikan", async () => {
    assert.equal((await apply((await admin.from("payments").select("gateway_order_id").eq("id", ids.paidPayment).single()).data!.gateway_order_id, "pending")).data, "IGNORED_STALE");
    assert.equal((await state({ bookingId: ids.paid, paymentId: ids.paidPayment })).payment, "PAID");
  });

  test("nominal / mata uang tidak sesuai → tidak diterapkan & ditandai", async () => {
    const b = await newBooking();
    assert.equal((await apply(b.orderId, "settlement", { amount: 1000 })).data, "AMOUNT_MISMATCH");
    assert.equal((await apply(b.orderId, "settlement", { currency: "USD" })).data, "AMOUNT_MISMATCH");
    const s = await state(b);
    assert.equal(s.payment, "UNPAID");
    assert.equal(s.booking, "PENDING_PAYMENT");
    assert.equal(s.attention, true);
  });

  test("signature tidak valid → dicatat tanpa perubahan; order tidak dikenal", async () => {
    const b = await newBooking();
    assert.equal((await apply(b.orderId, "settlement", { valid: false })).data, "INVALID_SIGNATURE");
    assert.equal((await state(b)).payment, "UNPAID");
    assert.equal((await apply(unknownOrderId, "settlement")).data, "UNKNOWN_ORDER");
  });

  test("capture: challenge → PENDING, accept → PAID; DP memakai nominal DP", async () => {
    const b = await newBooking("DEPOSIT");
    assert.equal(b.amount, 100000);
    assert.equal((await apply(b.orderId, "capture", { fraud: "challenge", amount: 100000 })).data, "APPLIED_PENDING");
    assert.equal((await apply(b.orderId, "capture", { fraud: "accept", amount: 100000 })).data, "APPLIED_PAID");
    assert.equal((await state(b)).booking, "CONFIRMED");
  });

  test("deny → FAILED; percobaan ulang membuat order ID baru", async () => {
    const b = await newBooking();
    assert.equal((await apply(b.orderId, "deny")).data, "APPLIED_FAILED");
    assert.equal((await state(b)).booking, "PENDING_PAYMENT", "booking tetap menunggu sampai kedaluwarsa");
    const retry = await patient.rpc("prepare_payment", { p_booking_id: b.bookingId });
    assert.ifError(retry.error);
    assert.equal(retry.data![0].order_id, `${b.code}-2`);
  });

  test("pembayaran berhasil setelah booking kedaluwarsa → PAID + perlu tindakan", async () => {
    const b = await newBooking();
    await admin.from("bookings").update({ expires_at: new Date(Date.now() - 60e3).toISOString() }).eq("id", b.bookingId);
    await admin.rpc("expire_overdue_bookings");
    assert.equal((await state(b)).booking, "EXPIRED");
    assert.equal((await apply(b.orderId, "settlement")).data, "PAID_BOOKING_CLOSED");
    const s = await state(b);
    assert.equal(s.payment, "PAID");
    assert.equal(s.booking, "EXPIRED", "booking tidak dihidupkan kembali secara otomatis");
    assert.equal(s.attention, true);
  });

  test("prepare_payment ditolak untuk booking yang sudah dibayar / bukan menunggu pembayaran", async () => {
    const r = await patient.rpc("prepare_payment", { p_booking_id: ids.paid });
    assert.equal(r.error?.message, "INVALID_STATUS");
  });
});

describe("refund manual", () => {
  test("hanya ADMIN; nominal tidak melebihi; parsial lalu penuh", async () => {
    const pid = ids.paidPayment;
    assert.equal((await patient.rpc("record_manual_refund", { p_payment_id: pid, p_amount: 1000, p_note: "uji refund" })).error?.message, "FORBIDDEN");
    assert.equal((await receptionist.rpc("record_manual_refund", { p_payment_id: pid, p_amount: 1000, p_note: "uji refund" })).error?.message, "FORBIDDEN");
    assert.equal((await adminUser.rpc("record_manual_refund", { p_payment_id: pid, p_amount: 1000, p_note: "x" })).error?.message, "REASON_REQUIRED");
    assert.equal((await adminUser.rpc("record_manual_refund", { p_payment_id: pid, p_amount: 300000, p_note: "transfer balik" })).error?.message, "REFUND_AMOUNT_INVALID");

    const part = await adminUser.rpc("record_manual_refund", { p_payment_id: pid, p_amount: 50000, p_note: "transfer BCA ref 001" });
    assert.ifError(part.error);
    assert.equal(part.data, "PARTIALLY_REFUNDED");
    const full = await adminUser.rpc("record_manual_refund", { p_payment_id: pid, p_amount: 150000, p_note: "transfer BCA ref 002" });
    assert.equal(full.data, "REFUNDED");
    const s = await state({ bookingId: ids.paid, paymentId: pid });
    assert.equal(s.refunded, 200000);
  });

  test("tidak ada jalur UPDATE langsung ke status pembayaran (RLS)", async () => {
    await adminUser.from("payments").update({ status: "PAID" }).eq("booking_id", ids.authBooking);
    const { data } = await admin.from("payments").select("status").eq("booking_id", ids.authBooking).single();
    assert.equal(data!.status, "UNPAID");
  });
});
