/**
 * Fase 8 terhadap database sungguhan: angka dashboard (diukur sebagai selisih agar data lain
 * tidak memengaruhi), pencatatan bayar di klinik, dan akun nonaktif kehilangan akses.
 *
 *   npm run test:admin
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
const password = `Adm!${randomUUID()}`;
const userIds: string[] = [];
const ids: Record<string, string> = {};
let receptionist: SupabaseClient, patient: SupabaseClient, adminUser: SupabaseClient;

type Summary = Record<string, number> & { today: string; trend: { date: string; count: number }[] };

async function makeUser(label: string, role: "PATIENT" | "ADMIN" | "RECEPTIONIST", phone?: string) {
  const email = `rls-test-adm-${runId}-${label}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, app_metadata: role === "PATIENT" ? {} : { app_role: role },
    user_metadata: { full_name: `rls-test ${label}`, ...(phone ? { phone } : {}) },
  });
  if (error) throw error;
  userIds.push(data.user.id);
  const c = createClient(url, anonKey, opts);
  await c.auth.signInWithPassword({ email, password });
  return { client: c, id: data.user.id };
}

const summary = async (c: SupabaseClient) => {
  const { data, error } = await c.rpc("dashboard_summary");
  assert.ifError(error);
  return data as unknown as Summary;
};

/** Booking langsung (service role) dengan jadwal relatif terhadap sekarang. */
async function insertBooking(code: string, startOffsetMin: number, status: string, price: number, payment: { type: string; amount: number; status: string; paidAt?: string }) {
  const start = new Date(Date.now() + startOffsetMin * 60e3);
  start.setUTCSeconds(0, 0);
  const b = await admin.from("bookings").insert({
    booking_code: `SK000000-${code}`, patient_id: ids.patientId, doctor_id: ids.doctor, service_id: ids.service,
    appointment_start: start.toISOString(), appointment_end: new Date(start.getTime() + 15 * 60e3).toISOString(),
    status, price_snapshot: price, expires_at: status === "PENDING_PAYMENT" ? new Date(Date.now() + 30 * 60e3).toISOString() : null,
  }).select("id").single();
  assert.ifError(b.error);
  const p = await admin.from("payments").insert({
    booking_id: b.data!.id, gateway: payment.type === "ONSITE" ? "onsite" : "midtrans", gateway_order_id: `SK000000-${code}-1`,
    amount: payment.amount, payment_type: payment.type, status: payment.status, paid_at: payment.paidAt ?? null,
  }).select("id").single();
  assert.ifError(p.error);
  return { bookingId: b.data!.id, paymentId: p.data!.id };
}

before(async () => {
  const svc = await admin.from("services").insert({ name: `rls-test adm ${runId}`, slug: `rls-test-adm-${runId}`, duration_minutes: 15, price: 100000 }).select("id").single();
  const doc = await admin.from("doctors").insert({ full_name: `rls-test adm dokter ${runId}`, specialty: "Uji" }).select("id").single();
  ids.service = svc.data!.id; ids.doctor = doc.data!.id;
  const p = await makeUser("patient", "PATIENT", "+6281700000001");
  patient = p.client;
  ids.patientId = (await admin.from("patients").select("id").eq("profile_id", p.id).single()).data!.id;
  receptionist = (await makeUser("recep", "RECEPTIONIST")).client;
  const a = await makeUser("admin", "ADMIN");
  adminUser = a.client; ids.adminId = a.id;
});

after(async () => {
  const b = (await admin.from("bookings").select("id").eq("doctor_id", ids.doctor)).data?.map((x) => x.id) ?? [];
  if (b.length) { await admin.from("payments").delete().in("booking_id", b); await admin.from("bookings").delete().in("id", b); }
  await admin.from("doctors").delete().eq("id", ids.doctor);
  await admin.from("services").delete().eq("id", ids.service);
  await admin.from("patients").delete().in("profile_id", userIds);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

describe("dashboard", () => {
  test("hanya staf", async () => {
    const { error } = await patient.rpc("dashboard_summary");
    assert.equal(error?.message, "FORBIDDEN");
    await summary(receptionist);
  });

  test("angka mengikuti definisinya (selisih sebelum/sesudah)", async (t) => {
    const hourWib = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false }).format(new Date()));
    if (hourWib >= 22) return t.skip("appointment +1 jam melewati tengah malam WIB");
    const before = await summary(receptionist);

    // 1) hari ini, terkonfirmasi, dibayar online 100rb hari ini
    await insertBooking(`${runId.slice(0, 6).toUpperCase()}`.padEnd(6, "0"), 60, "CONFIRMED", 100000, { type: "FULL", amount: 100000, status: "PAID", paidAt: new Date().toISOString() });
    // 2) menunggu pembayaran (belum kedaluwarsa), jadwal besok
    await insertBooking(`${runId.slice(2, 8).toUpperCase()}`, 60 * 26, "PENDING_PAYMENT", 100000, { type: "FULL", amount: 100000, status: "UNPAID" });
    // 3) selesai (bulan ini) dibayar 50rb lalu refund 20rb
    const done = await insertBooking(`${runId.slice(0, 4).toUpperCase()}F1`, -60 * 3, "COMPLETED", 80000, { type: "DEPOSIT", amount: 50000, status: "PARTIALLY_REFUNDED", paidAt: new Date().toISOString() });
    await admin.from("payments").update({ refunded_amount: 20000 }).eq("id", done.paymentId);

    const after = await summary(receptionist);
    const d = (k: string) => Number(after[k]) - Number(before[k]);
    assert.equal(d("bookings_this_month"), 3);
    assert.equal(d("pending_payments"), 1);
    assert.equal(d("collected_this_month"), 100000 + 50000 - 20000, "terkumpul = dibayar − refund");
    const startedThisMonth = new Date(Date.now() - 3 * 3600e3).getUTCMonth() === new Date().getUTCMonth();
    if (startedThisMonth) assert.equal(d("recognized_this_month"), 80000, "diakui = tarif booking selesai");
    const today = after.trend.at(-1)!.count - before.trend.at(-1)!.count;
    assert.equal(today, 3, "tren hari ini");
    assert.equal(after.trend.length, 14);
    assert.ok(after.trend.every((t) => /^\d{4}-\d{2}-\d{2}$/.test(t.date)), "tanggal tren berformat YYYY-MM-DD");
    assert.equal(after.trend.at(-1)!.date, after.today);
  });
});

describe("bayar di klinik", () => {
  test("staf mencatat lunas; hanya untuk ONSITE yang belum dibayar & booking aktif", async () => {
    const onsite = await insertBooking(`${runId.slice(0, 4).toUpperCase()}A1`, 60 * 30, "CONFIRMED", 120000, { type: "ONSITE", amount: 120000, status: "UNPAID" });
    assert.equal((await patient.rpc("record_onsite_payment", { p_payment_id: onsite.paymentId })).error?.message, "FORBIDDEN");
    assert.ifError((await receptionist.rpc("record_onsite_payment", { p_payment_id: onsite.paymentId })).error);
    const p = (await admin.from("payments").select("status, paid_at").eq("id", onsite.paymentId).single()).data!;
    assert.equal(p.status, "PAID");
    assert.ok(p.paid_at);
    assert.equal((await receptionist.rpc("record_onsite_payment", { p_payment_id: onsite.paymentId })).error?.message, "INVALID_STATUS", "tidak dua kali");
    const n = await admin.from("notification_logs").select("event_key").eq("booking_id", onsite.bookingId).eq("event_key", "payment_success");
    assert.equal(n.data!.length, 1, "notifikasi pembayaran berhasil diantrekan");

    const online = await insertBooking(`${runId.slice(0, 4).toUpperCase()}B2`, 60 * 31, "PENDING_PAYMENT", 100000, { type: "FULL", amount: 100000, status: "UNPAID" });
    assert.equal((await receptionist.rpc("record_onsite_payment", { p_payment_id: online.paymentId })).error?.message, "INVALID_STATUS", "pembayaran online tidak bisa ditandai lunas manual");

    const cancelled = await insertBooking(`${runId.slice(0, 4).toUpperCase()}C3`, 60 * 32, "CANCELLED", 100000, { type: "ONSITE", amount: 100000, status: "UNPAID" });
    assert.equal((await receptionist.rpc("record_onsite_payment", { p_payment_id: cancelled.paymentId })).error?.message, "INVALID_STATUS");
  });
});

describe("akun nonaktif", () => {
  test("admin yang dinonaktifkan kehilangan akses data meski token lama masih dipakai", async () => {
    const ok = await adminUser.from("audit_logs").select("id").limit(1);
    assert.ifError(ok.error);
    await admin.from("profiles").update({ is_active: false }).eq("id", ids.adminId);
    const p = await adminUser.from("patients").select("id").eq("id", ids.patientId);
    assert.equal(p.data?.length ?? 0, 0, "RLS: role nonaktif = tanpa akses staf");
    const r = await adminUser.from("clinic_rules").insert({ key: `rls_test_${runId}`, value_json: true });
    assert.ok(r.error);
    assert.equal((await adminUser.rpc("dashboard_summary")).error?.message, "FORBIDDEN");
  });
});
