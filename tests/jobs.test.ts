/**
 * Job terjadwal (Fase 9) terhadap database sungguhan: penguncian run, pemulihan run macet,
 * kedaluwarsa idempotent (hanya booking yang memenuhi syarat), dan zona waktu pengingat.
 *
 *   npm run test:jobs
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const runId = randomUUID().slice(0, 8);
const job = `rls_test_${runId}`;
const ids: Record<string, string> = {};
let seq = 0;

async function booking(status: string, startOffsetMin: number, expiresOffsetMin: number | null) {
  const start = new Date(Date.now() + startOffsetMin * 60e3);
  start.setUTCSeconds(0, 0);
  const code = `SK000000-${runId.slice(0, 4).toUpperCase()}${String(seq++).padStart(2, "0")}`;
  const b = await admin.from("bookings").insert({
    booking_code: code, patient_id: ids.patient, doctor_id: ids.doctor, service_id: ids.service,
    appointment_start: start.toISOString(), appointment_end: new Date(start.getTime() + 15 * 60e3).toISOString(),
    status, price_snapshot: 100000, expires_at: expiresOffsetMin === null ? null : new Date(Date.now() + expiresOffsetMin * 60e3).toISOString(),
  }).select("id").single();
  assert.ifError(b.error);
  await admin.from("payments").insert({ booking_id: b.data!.id, gateway: "midtrans", gateway_order_id: `${code}-1`, amount: 100000, payment_type: "FULL", status: "UNPAID" });
  return b.data!.id;
}
const statusOf = async (id: string) => (await admin.from("bookings").select("status").eq("id", id).single()).data!.status;

before(async () => {
  const s = await admin.from("services").insert({ name: `rls-test job ${runId}`, slug: `rls-test-job-${runId}`, duration_minutes: 15, price: 100000 }).select("id").single();
  const d = await admin.from("doctors").insert({ full_name: `rls-test job dokter ${runId}`, specialty: "Uji" }).select("id").single();
  const p = await admin.from("patients").insert({ full_name: `rls-test job pasien ${runId}`, phone: "+6281800000001" }).select("id").single();
  ids.service = s.data!.id; ids.doctor = d.data!.id; ids.patient = p.data!.id;
});

after(async () => {
  await admin.from("job_runs").delete().eq("job", job);
  const b = (await admin.from("bookings").select("id").eq("doctor_id", ids.doctor)).data?.map((x) => x.id) ?? [];
  if (b.length) { await admin.from("payments").delete().in("booking_id", b); await admin.from("bookings").delete().in("id", b); }
  await admin.from("doctors").delete().eq("id", ids.doctor);
  await admin.from("services").delete().eq("id", ids.service);
  await admin.from("patients").delete().eq("id", ids.patient);
});

describe("penguncian job", () => {
  test("5 pemanggilan bersamaan → tepat 1 berjalan, sisanya dicatat SKIPPED", async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => admin.rpc("start_job_run", { p_job: job })));
    for (const r of results) assert.ifError(r.error);
    const started = results.map((r) => r.data).filter(Boolean) as string[];
    assert.equal(started.length, 1);
    const { data } = await admin.from("job_runs").select("status").eq("job", job);
    assert.deepEqual(data!.map((r) => r.status).sort(), ["RUNNING", "SKIPPED", "SKIPPED", "SKIPPED", "SKIPPED"]);

    await admin.rpc("finish_job_run", { p_id: started[0], p_ok: true, p_summary: { ok: 1 }, p_error: "" });
    const again = await admin.rpc("start_job_run", { p_job: job });
    assert.ok(again.data, "setelah selesai, run berikutnya dapat berjalan");
    await admin.rpc("finish_job_run", { p_id: again.data!, p_ok: false, p_summary: null, p_error: "uji gagal" });
    const failed = (await admin.from("job_runs").select("status, error").eq("id", again.data!).single()).data!;
    assert.deepEqual(failed, { status: "FAILED", error: "uji gagal" });
  });

  test("run macet (> 15 menit) ditandai FAILED dan tidak memblokir run baru", async () => {
    const r = await admin.rpc("start_job_run", { p_job: job });
    await admin.from("job_runs").update({ started_at: new Date(Date.now() - 20 * 60e3).toISOString() }).eq("id", r.data!);
    const next = await admin.rpc("start_job_run", { p_job: job });
    assert.ok(next.data);
    const stuck = (await admin.from("job_runs").select("status, error").eq("id", r.data!).single()).data!;
    assert.equal(stuck.status, "FAILED");
    assert.match(stuck.error!, /15 menit/);
    await admin.rpc("finish_job_run", { p_id: next.data!, p_ok: true, p_summary: {}, p_error: "" });
  });

  test("anon/pengguna tidak dapat memulai job", async () => {
    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    assert.ok((await anon.rpc("start_job_run", { p_job: job })).error);
    assert.ok((await anon.rpc("expire_overdue_bookings")).error);
  });
});

describe("kedaluwarsa booking", () => {
  test("hanya PENDING_PAYMENT yang lewat batas; idempotent", async () => {
    const overdue = await booking("PENDING_PAYMENT", 60 * 48, -5);
    const notYet = await booking("PENDING_PAYMENT", 60 * 49, 20);
    const confirmed = await booking("CONFIRMED", 60 * 50, null);
    const cancelled = await booking("CANCELLED", 60 * 51, -60);
    const completed = await booking("COMPLETED", -60 * 5, null);

    const first = await admin.rpc("expire_overdue_bookings");
    assert.ifError(first.error);
    assert.ok((first.data as number) >= 1);
    assert.equal(await statusOf(overdue), "EXPIRED");
    assert.equal(await statusOf(notYet), "PENDING_PAYMENT");
    assert.equal(await statusOf(confirmed), "CONFIRMED");
    assert.equal(await statusOf(cancelled), "CANCELLED");
    assert.equal(await statusOf(completed), "COMPLETED");
    assert.equal((await admin.from("payments").select("status").eq("booking_id", overdue).single()).data!.status, "EXPIRED");

    const second = await admin.rpc("expire_overdue_bookings");
    assert.equal(second.data, 0, "dijalankan ulang tidak mengubah apa pun");
    const h = await admin.from("booking_status_history").select("to_status").eq("booking_id", overdue).eq("to_status", "EXPIRED");
    assert.equal(h.data!.length, 1, "riwayat EXPIRED hanya sekali");
  });
});

describe("zona waktu pengingat", () => {
  test("appointment 00:30 WIB: H-1 = 00:30 WIB hari sebelumnya; hari H (−2 jam) = 22:30 WIB hari sebelumnya", async () => {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
    const day = new Date(`${today}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + 5);
    const date = day.toISOString().slice(0, 10);
    const startIso = new Date(`${date}T00:30:00+07:00`).toISOString();
    const b = await admin.from("bookings").insert({
      booking_code: `SK000000-${runId.slice(0, 4).toUpperCase()}TZ`, patient_id: ids.patient, doctor_id: ids.doctor, service_id: ids.service,
      appointment_start: startIso, appointment_end: new Date(new Date(startIso).getTime() + 15 * 60e3).toISOString(), status: "CONFIRMED", price_snapshot: 0,
    }).select("id").single();
    assert.ifError(b.error);
    const rows = (await admin.from("notification_logs").select("event_key, scheduled_for").eq("booking_id", b.data!.id)).data!;
    const at = (k: string) => new Date(rows.find((r) => r.event_key === k)!.scheduled_for);
    const wib = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta", dateStyle: "short", timeStyle: "short" }).format(d);
    const prev = new Date(day); prev.setUTCDate(prev.getUTCDate() - 1);
    const prevDate = prev.toISOString().slice(0, 10);
    assert.equal(wib(at("appointment_reminder_1d")), `${prevDate} 00:30`);
    assert.equal(wib(at("appointment_reminder_same_day")), `${prevDate} 22:30`);
  });
});
