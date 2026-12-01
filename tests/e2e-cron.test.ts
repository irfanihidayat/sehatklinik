/**
 * E2E Fase 9: endpoint cron lewat server yang berjalan (DRY-RUN wajib).
 *  - auth CRON_SECRET
 *  - booking-expiration: booking yang SEBENARNYA sudah dibayar di Midtrans (webhook "hilang") direkonsiliasi
 *    menjadi CONFIRMED, bukan kedaluwarsa; booking lain yang lewat batas menjadi EXPIRED; idempotent
 *  - appointment-reminders: pengingat jatuh tempo diproses, yang belum jatuh tempo menunggu,
 *    pengingat untuk booking yang sudah selesai dilewati
 *  - job_runs tercatat & terlihat di halaman Pengaturan
 *   WHATSAPP_DRY_RUN=true CRON_SECRET=$E2E_CRON_SECRET npx next start -p 3123
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium, type Browser } from "playwright-core";
import { assertServerDryRun } from "./e2e-guard.ts";
import { createClient } from "@supabase/supabase-js";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3123";
const CRON = process.env.E2E_CRON_SECRET ?? "e2e-cron-secret-0123456789abcdef";
const SERVER_KEY = process.env.MIDTRANS_SERVER_KEY!;
assert.ok(SERVER_KEY?.startsWith("SB-"), "hanya Sandbox");
const MT = { Authorization: `Basic ${Buffer.from(`${SERVER_KEY}:`).toString("base64")}`, Accept: "application/json", "Content-Type": "application/json" };
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const runId = randomUUID().slice(0, 8);
const hex = () => randomUUID().replace(/-/g, "").slice(0, 6).toUpperCase();
const ids: Record<string, string> = {};
const userIds: string[] = [];
let browser: Browser;
let sandboxOrder = "";

const call = (path: string, auth = `Bearer ${CRON}`) => fetch(`${BASE}${path}`, { method: "POST", headers: auth ? { Authorization: auth } : {} });

async function booking(status: string, startOffsetH: number, expiresOffsetMin: number | null, payment: { snap: boolean; type?: string }) {
  const start = new Date(Date.now() + startOffsetH * 3600e3); start.setUTCSeconds(0, 0);
  const code = `SK000000-${hex()}`;
  const b = await admin.from("bookings").insert({
    booking_code: code, patient_id: ids.patient, doctor_id: ids.doctor, service_id: ids.service,
    appointment_start: start.toISOString(), appointment_end: new Date(start.getTime() + 30 * 60e3).toISOString(), status, price_snapshot: 100000,
    expires_at: expiresOffsetMin === null ? null : new Date(Date.now() + expiresOffsetMin * 60e3).toISOString(),
  }).select("id").single();
  assert.ifError(b.error);
  await admin.from("payments").insert({
    booking_id: b.data!.id, gateway: payment.type === "ONSITE" ? "onsite" : "midtrans", gateway_order_id: `${code}-1`, amount: 100000,
    payment_type: payment.type ?? "FULL", status: "UNPAID", snap_token: payment.snap ? "e2e-token" : null,
  });
  return { id: b.data!.id, orderId: `${code}-1` };
}
const statusOf = async (id: string) => (await admin.from("bookings").select("status").eq("id", id).single()).data!.status;

before(async () => {
  browser = await chromium.launch({ channel: "chrome" });
  await assertServerDryRun(browser, BASE);
  const s = await admin.from("services").insert({ name: `E2E Cron ${runId}`, slug: `e2e-cron-${runId}`, duration_minutes: 30, price: 100000 }).select("id").single();
  const d = await admin.from("doctors").insert({ full_name: `dr. E2E Cron ${runId}`, specialty: "Uji" }).select("id").single();
  const p = await admin.from("patients").insert({ full_name: `E2E Cron ${runId}`, phone: "+6281299997777" }).select("id").single();
  ids.service = s.data!.id; ids.doctor = d.data!.id; ids.patient = p.data!.id;
});

after(async () => {
  if (sandboxOrder) await fetch(`https://api.sandbox.midtrans.com/v2/${sandboxOrder}/cancel`, { method: "POST", headers: MT }).catch(() => undefined);
  const b = (await admin.from("bookings").select("id").eq("doctor_id", ids.doctor ?? "")).data?.map((x) => x.id) ?? [];
  if (b.length) {
    const pays = (await admin.from("payments").select("id").in("booking_id", b)).data!.map((x) => x.id);
    await admin.from("payment_events").delete().in("payment_id", pays);
    await admin.from("payments").delete().in("booking_id", b);
    await admin.from("bookings").delete().in("id", b);
  }
  if (ids.doctor) await admin.from("doctors").delete().eq("id", ids.doctor);
  if (ids.service) await admin.from("services").delete().eq("id", ids.service);
  if (ids.patient) await admin.from("patients").delete().eq("id", ids.patient);
  await admin.from("audit_logs").delete().in("actor_profile_id", userIds);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
  await browser?.close();
});

test("endpoint cron menolak tanpa secret / secret salah", async () => {
  for (const path of ["/api/cron/booking-expiration", "/api/cron/appointment-reminders"]) {
    assert.equal((await call(path, "")).status, 401);
    assert.equal((await call(path, "Bearer bukan-secret-yang-benar-sama-sekali")).status, 401);
  }
});

test("booking-expiration: rekonsiliasi pembayaran yang terlewat webhook, lalu kedaluwarsa yang memang belum dibayar", async () => {
  // A) sudah dibayar sungguhan di Midtrans Sandbox, tetapi webhook tidak pernah sampai & batas waktu lewat
  const paid = await booking("PENDING_PAYMENT", 48, 30, { snap: true });
  sandboxOrder = paid.orderId;
  const charge = (await (await fetch("https://api.sandbox.midtrans.com/v2/charge", {
    method: "POST", headers: MT,
    body: JSON.stringify({ payment_type: "bank_transfer", bank_transfer: { bank: "bca" }, transaction_details: { order_id: paid.orderId, gross_amount: 100000 } }),
  })).json()) as { status_code: string; va_numbers: { va_number: string }[] };
  assert.equal(charge.status_code, "201");
  const sim = await browser.newPage();
  await sim.goto("https://simulator.sandbox.midtrans.com/bca/va/index");
  await sim.locator('input[name="va_number"]').fill(charge.va_numbers[0].va_number);
  await sim.locator('input[type="submit"]').click();
  await sim.locator('input[type="submit"][value="Pay"], button:has-text("Pay")').first().click();
  await sim.getByText("Simulated payment is successful.").waitFor({ timeout: 20_000 });
  await sim.close();
  await admin.from("bookings").update({ expires_at: new Date(Date.now() - 60e3).toISOString() }).eq("id", paid.id);

  // B) lewat batas, tanpa transaksi gateway → harus EXPIRED
  const unpaid = await booking("PENDING_PAYMENT", 49, -5, { snap: false });

  const res = await call("/api/cron/booking-expiration");
  assert.equal(res.status, 200);
  const body = (await res.json()) as { status: string; summary: { reconcile: Record<string, number>; expiredBookings: number } };
  assert.equal(body.status, "SUCCEEDED");
  assert.ok((body.summary.reconcile.APPLIED_PAID ?? 0) >= 1, JSON.stringify(body.summary));
  assert.equal(await statusOf(paid.id), "CONFIRMED", "dibayar → terkonfirmasi, bukan kedaluwarsa");
  assert.equal(await statusOf(unpaid.id), "EXPIRED");
  sandboxOrder = ""; // sudah settlement

  const again = (await (await call("/api/cron/booking-expiration")).json()) as { summary: { expiredBookings: number } };
  assert.equal(again.summary.expiredBookings, 0, "idempotent");
});

test("appointment-reminders: jatuh tempo diproses, belum jatuh tempo menunggu, booking selesai dilewati", async () => {
  const conf = await booking("CONFIRMED", 72, null, { snap: false, type: "ONSITE" });
  const done = await booking("COMPLETED", -2, null, { snap: false, type: "ONSITE" });
  // pengingat H-1 dibuat 'jatuh tempo' sekarang; pengingat hari H tetap di masa depan
  await admin.from("notification_logs").update({ scheduled_for: new Date(Date.now() - 60e3).toISOString() })
    .eq("booking_id", conf.id).eq("event_key", "appointment_reminder_1d");
  // pengingat tersisa untuk booking yang sudah selesai (mis. race) → worker harus melewatinya
  await admin.from("notification_logs").insert({
    booking_id: done.id, patient_id: ids.patient, template_key: "appointment_reminder_same_day", event_key: "appointment_reminder_same_day",
    idempotency_key: `appointment_reminder_same_day:${done.id}:e2e`, status: "PENDING", scheduled_for: new Date(Date.now() - 60e3).toISOString(),
  });

  const res = await call("/api/cron/appointment-reminders");
  assert.equal(res.status, 200);
  const st = async (id: string, ev: string) => (await admin.from("notification_logs").select("status, last_error").eq("booking_id", id).eq("event_key", ev).single()).data!;
  assert.equal((await st(conf.id, "appointment_reminder_1d")).status, "SIMULATED");
  assert.equal((await st(conf.id, "appointment_reminder_same_day")).status, "PENDING");
  const skipped = await st(done.id, "appointment_reminder_same_day");
  assert.equal(skipped.status, "SKIPPED");
  assert.match(skipped.last_error!, /COMPLETED/);
});

test("job tercatat di job_runs dan terlihat normal di halaman Pengaturan", async () => {
  const { data } = await admin.from("job_runs").select("job, status").in("job", ["booking_expiration", "appointment_reminders"]).order("started_at", { ascending: false }).limit(10);
  assert.ok(data!.some((r) => r.job === "booking_expiration" && r.status === "SUCCEEDED"));
  assert.ok(data!.some((r) => r.job === "appointment_reminders" && r.status === "SUCCEEDED"));

  const pw = `E2e!${randomUUID()}`;
  const u = await admin.auth.admin.createUser({ email: `rls-test-e2e-cron-${runId}@example.com`, password: pw, email_confirm: true, app_metadata: { app_role: "ADMIN" } });
  userIds.push(u.data.user!.id);
  const page = await browser.newPage();
  await page.goto(`${BASE}/masuk`);
  await page.getByLabel("Email").fill(u.data.user!.email!);
  await page.getByLabel("Kata sandi").fill(pw);
  await page.getByRole("button", { name: "Masuk" }).click();
  await page.waitForURL(`${BASE}/admin`);
  await page.goto(`${BASE}/admin/settings`);
  const jobs = page.locator("li", { hasText: "Kedaluwarsa booking & rekonsiliasi pembayaran" });
  await jobs.getByText("Normal").waitFor();
  await page.locator("li", { hasText: "Pengingat & pengiriman notifikasi" }).getByText("Normal").waitFor();
});
