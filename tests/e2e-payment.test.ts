/**
 * Uji LIVE Midtrans Sandbox (Fase 6) melalui server aplikasi yang berjalan:
 *   1. Pasien menekan "Bayar sekarang" → Snap token dibuat server → popup Snap Sandbox terbuka.
 *   2. Transaksi VA BCA sungguhan dibuat di Sandbox untuk order ID yang sama.
 *   3. Webhook: signature valid → status diambil dari Get Status API (pending).
 *   4. Notifikasi palsu "settlement" dengan signature valid TIDAK membuat lunas (Midtrans masih pending).
 *   5. Signature tidak valid → 401.
 *   6. Pembayaran nyata via Midtrans Payment Simulator → halaman detail menyinkronkan status
 *      dari Get Status → PAID & booking CONFIRMED. Notifikasi ulang → idempotent.
 *
 * Prasyarat: server BARU berjalan di E2E_BASE_URL, key Sandbox di .env.local. Hanya Sandbox.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { chromium, type Browser, type Page } from "playwright-core";
import { assertServerDryRun } from "./e2e-guard.ts";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3123";
const SERVER_KEY = process.env.MIDTRANS_SERVER_KEY!;
assert.ok(process.env.MIDTRANS_IS_PRODUCTION !== "true" && SERVER_KEY?.startsWith("SB-"), "uji ini hanya untuk Sandbox");
const MT_AUTH = { Authorization: `Basic ${Buffer.from(`${SERVER_KEY}:`).toString("base64")}`, Accept: "application/json", "Content-Type": "application/json" };

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, opts);
const runId = randomUUID().slice(0, 8);
const password = `E2e!${randomUUID()}`;
const userIds: string[] = [];
const ids: Record<string, string> = {};
let browser: Browser;
let page: Page;
let patient: SupabaseClient;
let orderId = "";
let testOrderId = "";
let vaNumber = "";

const sign = (o: string, code: string, gross: string) => createHash("sha512").update(o + code + gross + SERVER_KEY).digest("hex");
const webhook = (body: unknown) =>
  fetch(`${BASE}/api/webhooks/midtrans`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

function jakartaDate(addDays: number) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + addDays);
  return d.toISOString().slice(0, 10);
}

const payState = async () => {
  const p = await admin.from("payments").select("status, gateway_status, snap_token").eq("booking_id", ids.booking).order("created_at", { ascending: false }).limit(1).single();
  const b = await admin.from("bookings").select("status").eq("id", ids.booking).single();
  return { payment: p.data!.status, gateway: p.data!.gateway_status, token: p.data!.snap_token, booking: b.data!.status };
};

before(async () => {
  browser = await chromium.launch({ channel: "chrome" });
  await assertServerDryRun(browser, BASE); // jangan kirim WhatsApp sungguhan ke nomor rekaan
  const svc = await admin.from("services").insert({ name: `E2E Bayar ${runId}`, slug: `e2e-pay-${runId}`, duration_minutes: 30, price: 125000 }).select("id").single();
  const doc = await admin.from("doctors").insert({ full_name: `dr. E2E Bayar ${runId}`, specialty: "Uji" }).select("id").single();
  assert.ifError(svc.error); assert.ifError(doc.error);
  ids.service = svc.data!.id; ids.doctor = doc.data!.id;
  await admin.from("doctor_services").insert({ doctor_id: ids.doctor, service_id: ids.service });
  await admin.from("doctor_schedules").insert([0, 1, 2, 3, 4, 5, 6].map((d) => ({ doctor_id: ids.doctor, day_of_week: d, start_time: "08:00", end_time: "17:00" })));

  const email = `rls-test-e2e-pay-${runId}@example.com`;
  const u = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `E2E Bayar ${runId}`, phone: "+6281277700001" } });
  assert.ifError(u.error);
  userIds.push(u.data.user.id);
  patient = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, opts);
  await patient.auth.signInWithPassword({ email, password });

  const bk = await patient.rpc("create_booking", {
    p_service_id: ids.service, p_doctor_id: ids.doctor,
    p_start: new Date(`${jakartaDate(2)}T09:00:00+07:00`).toISOString(), p_payment_option: "FULL",
  });
  assert.ifError(bk.error);
  ids.booking = (bk.data as { booking_id: string }[])[0].booking_id;

  page = await browser.newPage();
  await page.goto(`${BASE}/masuk`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Kata sandi").fill(password);
  await page.getByRole("button", { name: "Masuk" }).click();
  await page.waitForURL(`${BASE}/patient`);
});

after(async () => {
  if (orderId) await fetch(`https://api.sandbox.midtrans.com/v2/${orderId}/cancel`, { method: "POST", headers: MT_AUTH }).catch(() => undefined);
  const { data: pays } = await admin.from("payments").select("id").eq("booking_id", ids.booking ?? "");
  await admin.from("payment_events").delete().in("payment_id", (pays ?? []).map((p) => p.id));
  if (testOrderId) await admin.from("payment_events").delete().like("provider_event_id", "midtrans:invalid:%").eq("payload_redacted->>order_id", testOrderId);
  await admin.from("payments").delete().eq("booking_id", ids.booking ?? "");
  await admin.from("bookings").delete().eq("doctor_id", ids.doctor ?? "");
  await admin.from("doctors").delete().eq("id", ids.doctor ?? "");
  await admin.from("services").delete().eq("id", ids.service ?? "");
  await admin.from("patients").delete().in("profile_id", userIds);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
  await browser?.close();
});

test("tombol Bayar membuat Snap token di server dan membuka Snap Sandbox", async () => {
  await page.goto(`${BASE}/patient/bookings/${ids.booking}`);
  await page.getByRole("button", { name: "Bayar sekarang" }).click();
  const snapFrame = page.locator('iframe[src*="app.sandbox.midtrans.com"]');
  await snapFrame.waitFor({ timeout: 20_000 });
  const s = await payState();
  assert.ok(s.token, "snap_token tersimpan di server");
  assert.equal(s.payment, "UNPAID", "membuka Snap tidak mengubah status");
  const p = await admin.from("payments").select("gateway_order_id, amount").eq("booking_id", ids.booking).single();
  orderId = testOrderId = p.data!.gateway_order_id;
  assert.equal(Number(p.data!.amount), 125000);
});

test("transaksi VA nyata di Sandbox; webhook ber-signature → status dari Get Status (pending)", async () => {
  const charge = await fetch("https://api.sandbox.midtrans.com/v2/charge", {
    method: "POST", headers: MT_AUTH,
    body: JSON.stringify({ payment_type: "bank_transfer", bank_transfer: { bank: "bca" }, transaction_details: { order_id: orderId, gross_amount: 125000 } }),
  });
  const cj = (await charge.json()) as { status_code: string; va_numbers?: { va_number: string }[]; transaction_id: string };
  assert.equal(cj.status_code, "201", `charge sandbox: ${JSON.stringify(cj).slice(0, 200)}`);
  vaNumber = cj.va_numbers![0].va_number;

  const res = await webhook({ order_id: orderId, status_code: "201", gross_amount: "125000.00", transaction_status: "pending", transaction_id: cj.transaction_id, signature_key: sign(orderId, "201", "125000.00") });
  assert.equal(res.status, 200);
  assert.equal(((await res.json()) as { result: string }).result, "APPLIED_PENDING");
  const s = await payState();
  assert.equal(s.payment, "PENDING");
  assert.equal(s.booking, "PENDING_PAYMENT");
});

test("notifikasi 'settlement' palsu (signature valid) tidak membuat lunas karena Midtrans masih pending", async () => {
  const res = await webhook({ order_id: orderId, status_code: "200", gross_amount: "125000.00", transaction_status: "settlement", signature_key: sign(orderId, "200", "125000.00") });
  assert.equal(res.status, 200);
  const result = ((await res.json()) as { result: string }).result;
  assert.ok(["DUPLICATE", "IGNORED_STALE"].includes(result), result);
  assert.equal((await payState()).payment, "PENDING");
});

test("signature tidak valid ditolak 401", async () => {
  const res = await webhook({ order_id: orderId, status_code: "200", gross_amount: "125000.00", transaction_status: "settlement", signature_key: "0".repeat(128) });
  assert.equal(res.status, 401);
  assert.equal((await payState()).payment, "PENDING");
  const bad = await webhook("not json" as never);
  assert.equal(bad.status, 401);
});

test("pembayaran nyata via Payment Simulator → sinkronisasi Get Status → PAID & CONFIRMED", async () => {
  const sim = await browser.newPage();
  await sim.goto("https://simulator.sandbox.midtrans.com/bca/va/index");
  await sim.locator('input[name="va_number"]').fill(vaNumber);
  await sim.getByRole("button", { name: "Inquire" }).or(sim.locator('input[type="submit"][value="Inquire"]')).first().click();
  await sim.locator('input[type="submit"][value="Pay"], button:has-text("Pay")').first().click({ timeout: 20_000 });
  await sim.waitForLoadState("networkidle");
  await sim.getByText("Simulated payment is successful.").waitFor({ timeout: 20_000 });
  await sim.close();

  // Pasien kembali dari halaman pembayaran: server memeriksa Get Status (tanpa webhook).
  await page.goto(`${BASE}/patient/bookings/${ids.booking}?bayar=selesai`);
  await page.getByText("Terkonfirmasi", { exact: true }).first().waitFor({ timeout: 70_000 });
  const s = await payState();
  assert.equal(s.payment, "PAID");
  assert.equal(s.gateway, "settlement");
  assert.equal(s.booking, "CONFIRMED");
  assert.equal(await page.getByRole("button", { name: /Bayar sekarang|Lanjutkan pembayaran/ }).count(), 0);

  // Notifikasi settlement dari Midtrans datang belakangan → idempotent.
  const res = await webhook({ order_id: orderId, status_code: "200", gross_amount: "125000.00", transaction_status: "settlement", signature_key: sign(orderId, "200", "125000.00") });
  assert.ok(["DUPLICATE", "IGNORED_STALE"].includes(((await res.json()) as { result: string }).result));
  orderId = ""; // sudah lunas, tidak perlu dibatalkan
});
