/**
 * Outbox notifikasi (Fase 7) terhadap database sungguhan: trigger mengantrekan event pada transaksi
 * yang sama, idempotensi, penjadwalan/pembatalan pengingat, klaim paralel, retry terbatas, otorisasi.
 *
 *   npm run test:notification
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
const password = `Ntf!${randomUUID()}`;
const userIds: string[] = [];
const ids: Record<string, string> = {};
let receptionist: SupabaseClient, adminUser: SupabaseClient, patient: SupabaseClient;

function jakartaDate(addDays: number) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + addDays);
  return d.toISOString().slice(0, 10);
}
const wib = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00+07:00`).toISOString();

async function makeUser(label: string, role: "PATIENT" | "ADMIN" | "RECEPTIONIST", phone?: string) {
  const email = `rls-test-ntf-${runId}-${label}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
    app_metadata: role === "PATIENT" ? {} : { app_role: role },
    user_metadata: { full_name: `rls-test ${label}`, ...(phone ? { phone } : {}) },
  });
  if (error) throw error;
  userIds.push(data.user.id);
  const c = createClient(url, anonKey, opts);
  await c.auth.signInWithPassword({ email, password });
  return { client: c, id: data.user.id };
}

const logs = async (bookingId: string) => {
  const { data } = await admin.from("notification_logs").select("event_key, status, scheduled_for, idempotency_key, destination_masked").eq("booking_id", bookingId).order("created_at");
  return data!;
};
const events = (rows: { event_key: string | null; status: string }[], status?: string) =>
  rows.filter((r) => !status || r.status === status).map((r) => r.event_key).sort();

async function book(date: string, hhmm: string) {
  const { data, error } = await receptionist.rpc("create_booking", {
    p_service_id: ids.service, p_doctor_id: ids.doctor, p_start: wib(date, hhmm), p_payment_option: "FULL", p_patient_id: ids.patientId,
  });
  assert.ifError(error);
  return (data as { booking_id: string }[])[0].booking_id;
}

/** Tandai pembayaran lunas seperti jalur webhook (service role). */
async function pay(bookingId: string) {
  const p = await admin.from("payments").select("gateway_order_id").eq("booking_id", bookingId).single();
  const r = await admin.rpc("apply_payment_status", {
    p_order_id: p.data!.gateway_order_id, p_transaction_status: "settlement", p_fraud_status: "", p_gross_amount: 100000,
    p_currency: "IDR", p_transaction_id: `t-${bookingId}`, p_event_key: `test:${runId}:${bookingId}`, p_event_type: "notification",
    p_payload_redacted: {}, p_signature_valid: true,
  });
  assert.equal(r.data, "APPLIED_PAID");
}

before(async () => {
  const svc = await admin.from("services").insert({ name: `rls-test ntf ${runId}`, slug: `rls-test-ntf-${runId}`, duration_minutes: 30, price: 100000 }).select("id").single();
  const doc = await admin.from("doctors").insert({ full_name: `rls-test ntf dokter ${runId}`, specialty: "Uji" }).select("id").single();
  ids.service = svc.data!.id; ids.doctor = doc.data!.id;
  await admin.from("doctor_services").insert({ doctor_id: ids.doctor, service_id: ids.service });
  await admin.from("doctor_schedules").insert([0, 1, 2, 3, 4, 5, 6].map((d) => ({ doctor_id: ids.doctor, day_of_week: d, start_time: "08:00", end_time: "17:00" })));
  const p = await makeUser("patient", "PATIENT", "+6281600000001");
  patient = p.client;
  ids.patientId = (await admin.from("patients").select("id").eq("profile_id", p.id).single()).data!.id;
  receptionist = (await makeUser("recep", "RECEPTIONIST")).client;
  adminUser = (await makeUser("admin", "ADMIN")).client;
});

after(async () => {
  const { data: bks } = await admin.from("bookings").select("id").eq("doctor_id", ids.doctor);
  const b = (bks ?? []).map((x) => x.id);
  if (b.length) {
    const pays = (await admin.from("payments").select("id").in("booking_id", b)).data!.map((x) => x.id);
    await admin.from("payment_events").delete().in("payment_id", pays);
    await admin.from("payments").delete().in("booking_id", b);
    await admin.from("bookings").delete().in("id", b); // notification_logs ikut terhapus (cascade)
  }
  await admin.from("doctors").delete().eq("id", ids.doctor);
  await admin.from("services").delete().eq("id", ids.service);
  await admin.from("patients").delete().in("profile_id", userIds);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

describe("antrean dari trigger", () => {
  test("booking dibuat → booking_created (nomor dimasking)", async () => {
    ids.b1 = await book(jakartaDate(3), "09:00");
    const rows = await logs(ids.b1);
    assert.deepEqual(events(rows), ["booking_created"]);
    assert.equal(rows[0].status, "PENDING");
    assert.equal(rows[0].destination_masked, "6281****0001");
  });

  test("Snap token tersimpan → payment_instruction (sekali saja)", async () => {
    await admin.from("payments").update({ snap_token: "tok-1" }).eq("booking_id", ids.b1);
    await admin.from("payments").update({ snap_redirect_url: "https://example.invalid" }).eq("booking_id", ids.b1);
    assert.deepEqual(events(await logs(ids.b1)), ["booking_created", "payment_instruction"]);
  });

  test("lunas → payment_success + booking_confirmed + 2 pengingat terjadwal", async () => {
    await pay(ids.b1);
    const rows = await logs(ids.b1);
    assert.deepEqual(events(rows), ["appointment_reminder_1d", "appointment_reminder_same_day", "booking_confirmed", "booking_created", "payment_instruction", "payment_success"]);
    const start = new Date(wib(jakartaDate(3), "09:00")).getTime();
    const r1d = rows.find((r) => r.event_key === "appointment_reminder_1d")!;
    const rSame = rows.find((r) => r.event_key === "appointment_reminder_same_day")!;
    assert.equal(new Date(r1d.scheduled_for).getTime(), start - 1440 * 60e3, "H-1 = 24 jam sebelum");
    assert.equal(new Date(rSame.scheduled_for).getTime(), start - 120 * 60e3, "hari H = 2 jam sebelum");
  });

  test("perubahan berulang tidak menggandakan antrean (idempotent)", async () => {
    // pembayaran yang sama diterapkan ulang → tidak ada event baru
    const p = await admin.from("payments").select("gateway_order_id").eq("booking_id", ids.b1).single();
    await admin.rpc("apply_payment_status", {
      p_order_id: p.data!.gateway_order_id, p_transaction_status: "settlement", p_fraud_status: "", p_gross_amount: 100000,
      p_currency: "IDR", p_transaction_id: "x", p_event_key: `test:${runId}:again`, p_event_type: "notification", p_payload_redacted: {}, p_signature_valid: true,
    });
    assert.equal((await logs(ids.b1)).length, 6);
  });

  test("reschedule → booking_rescheduled; pengingat lama di-SKIP, pengingat baru dijadwalkan", async () => {
    const r = await receptionist.rpc("reschedule_booking", { p_booking_id: ids.b1, p_new_start: wib(jakartaDate(4), "10:00") });
    assert.ifError(r.error);
    const rows = await logs(ids.b1);
    assert.ok(events(rows).includes("booking_rescheduled"));
    assert.deepEqual(events(rows, "SKIPPED"), ["appointment_reminder_1d", "appointment_reminder_same_day"]);
    const pendingReminders = rows.filter((x) => x.status === "PENDING" && x.event_key?.startsWith("appointment_reminder"));
    assert.equal(pendingReminders.length, 2);
    assert.ok(pendingReminders.every((x) => x.idempotency_key.endsWith(":r1")));
  });

  test("dibatalkan → booking_cancelled; semua pengingat di-SKIP", async () => {
    const r = await receptionist.rpc("cancel_booking", { p_booking_id: ids.b1, p_reason: "uji" });
    assert.ifError(r.error);
    const rows = await logs(ids.b1);
    assert.ok(events(rows).includes("booking_cancelled"));
    assert.equal(rows.filter((x) => x.event_key?.startsWith("appointment_reminder") && x.status === "PENDING").length, 0);
  });

  test("pengingat yang waktunya sudah lewat tidak dibuat", async () => {
    // booking terkonfirmasi untuk ~3 jam lagi: H-1 sudah lewat, hari H (−2 jam) masih akan datang
    const start = new Date(Date.now() + 3 * 3600e3); start.setUTCSeconds(0, 0);
    const ins = await admin.from("bookings").insert({
      booking_code: `SK000000-${runId.slice(0, 6).toUpperCase()}`, patient_id: ids.patientId, doctor_id: ids.doctor, service_id: ids.service,
      appointment_start: start.toISOString(), appointment_end: new Date(start.getTime() + 30 * 60e3).toISOString(), status: "CONFIRMED", price_snapshot: 0,
    }).select("id").single();
    assert.ifError(ins.error);
    assert.deepEqual(events(await logs(ins.data!.id)), ["appointment_reminder_same_day", "booking_confirmed", "booking_created"]);
  });
});

describe("worker", () => {
  test("klaim paralel tidak mengambil baris yang sama dua kali", async () => {
    const b = await book(jakartaDate(5), "11:00");
    const [a, c] = await Promise.all([admin.rpc("claim_notifications", { p_limit: 100 }), admin.rpc("claim_notifications", { p_limit: 100 })]);
    assert.ifError(a.error); assert.ifError(c.error);
    const claimedA = (a.data as { id: string }[]).map((x) => x.id);
    const claimedB = (c.data as { id: string }[]).map((x) => x.id);
    assert.equal(claimedA.filter((id) => claimedB.includes(id)).length, 0, "tidak ada baris yang diklaim dua kali");
    const mine = (await admin.from("notification_logs").select("id, status").eq("booking_id", b)).data!;
    assert.ok(mine.every((r) => r.status === "PROCESSING"));
    // kembalikan semua baris yang diklaim tes ini (termasuk milik data lain, bila ada) agar worker sungguhan tetap memprosesnya
    await admin.from("notification_logs").update({ status: "PENDING", locked_at: null }).in("id", [...claimedA, ...claimedB]).eq("status", "PROCESSING");
    ids.workerBooking = b;
  });

  test("retry terbatas dengan backoff, lalu gagal permanen", async () => {
    const row = (await admin.from("notification_logs").select("id").eq("booking_id", ids.workerBooking).single()).data!;
    for (let attempt = 1; attempt <= 5; attempt++) {
      await admin.from("notification_logs").update({ status: "PROCESSING", attempt_count: attempt }).eq("id", row.id);
      const r = await admin.rpc("complete_notification", { p_id: row.id, p_outcome: "RETRY", p_provider: "test", p_provider_message_id: "", p_error: "timeout" });
      if (attempt < 5) {
        assert.equal(r.data, "FAILED");
        const n = (await admin.from("notification_logs").select("next_attempt_at").eq("id", row.id).single()).data!;
        const waitMin = (new Date(n.next_attempt_at!).getTime() - Date.now()) / 60e3;
        assert.ok(Math.abs(waitMin - 2 ** attempt) < 1, `backoff ${2 ** attempt} menit (actual ${waitMin.toFixed(1)})`);
      } else {
        assert.equal(r.data, "PERMANENT_FAILURE");
      }
    }
    ids.failedLog = row.id;
  });

  test("hasil hanya dapat dicatat untuk baris yang sedang diproses", async () => {
    const r = await admin.rpc("complete_notification", { p_id: ids.failedLog, p_outcome: "SENT", p_provider: "test", p_provider_message_id: "x", p_error: "" });
    assert.equal(r.data, null);
  });

  test("kirim ulang hanya oleh ADMIN dan hanya untuk notifikasi gagal", async () => {
    assert.equal((await receptionist.rpc("retry_notification", { p_id: ids.failedLog })).error?.message, "FORBIDDEN");
    assert.ifError((await adminUser.rpc("retry_notification", { p_id: ids.failedLog })).error);
    const n = (await admin.from("notification_logs").select("status, attempt_count").eq("id", ids.failedLog).single()).data!;
    assert.deepEqual(n, { status: "PENDING", attempt_count: 0 });
    assert.equal((await adminUser.rpc("retry_notification", { p_id: ids.failedLog })).error?.message, "INVALID_STATUS");
  });

  test("pasien/anon tidak dapat mengklaim, melihat log, atau mengantrekan", async () => {
    assert.ok((await patient.rpc("claim_notifications", { p_limit: 1 })).error);
    const l = await patient.from("notification_logs").select("id").limit(1);
    assert.equal(l.data?.length ?? 0, 0);
    const ins = await patient.from("notification_logs").insert({ template_key: "x", idempotency_key: `hack:${runId}` });
    assert.ok(ins.error);
  });
});
