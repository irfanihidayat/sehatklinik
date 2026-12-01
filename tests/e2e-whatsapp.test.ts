/**
 * E2E Fase 7: outbox WhatsApp lewat server yang berjalan (mode simulasi bila token kosong).
 * Prasyarat: server berjalan dalam DRY-RUN dengan CRON_SECRET yang sama dengan E2E_CRON_SECRET:
 *   WHATSAPP_DRY_RUN=true CRON_SECRET=$E2E_CRON_SECRET npx next start -p 3123
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium, type Browser, type Page } from "playwright-core";
import { assertServerDryRun } from "./e2e-guard.ts";
import { createClient } from "@supabase/supabase-js";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3123";
const CRON = process.env.E2E_CRON_SECRET ?? "e2e-cron-secret-0123456789abcdef";
// Tes ini membuat pasien dengan nomor rekaan dan menjalankan worker: server WAJIB dry-run.
const SIMULATED = true;
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const runId = randomUUID().slice(0, 8);
const password = `E2e!${randomUUID()}`;
const userIds: string[] = [];
const ids: Record<string, string> = {};
let browser: Browser;
let originalBody = "";

async function makeUser(role: "PATIENT" | "ADMIN", phone?: string) {
  const email = `rls-test-e2e-wa-${runId}-${role.toLowerCase()}-${userIds.length}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, app_metadata: role === "PATIENT" ? {} : { app_role: role },
    user_metadata: { full_name: `E2E WA ${role}`, ...(phone ? { phone } : {}) },
  });
  if (error) throw error;
  userIds.push(data.user.id);
  return { email, id: data.user.id };
}
async function login(page: Page, email: string) {
  await page.goto(`${BASE}/masuk`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Kata sandi").fill(password);
  await page.getByRole("button", { name: "Masuk" }).click();
  await page.waitForLoadState("networkidle");
}
const cron = (auth?: string) => fetch(`${BASE}/api/cron/notifications`, { method: "POST", headers: auth ? { Authorization: auth } : {} });
const logStatus = async (bookingId: string, event: string) =>
  (await admin.from("notification_logs").select("status, provider").eq("booking_id", bookingId).eq("event_key", event).maybeSingle()).data;

before(async () => {
  browser = await chromium.launch({ channel: "chrome" });

  await assertServerDryRun(browser, BASE); // jangan kirim WhatsApp sungguhan ke nomor rekaan

  const svc = await admin.from("services").insert({ name: `E2E WA ${runId}`, slug: `e2e-wa-${runId}`, duration_minutes: 30, price: 0 }).select("id").single();
  const doc = await admin.from("doctors").insert({ full_name: `dr. E2E WA ${runId}`, specialty: "Uji" }).select("id").single();
  ids.service = svc.data!.id; ids.doctor = doc.data!.id;
  await admin.from("doctor_services").insert({ doctor_id: ids.doctor, service_id: ids.service });
  await admin.from("doctor_schedules").insert([0, 1, 2, 3, 4, 5, 6].map((d) => ({ doctor_id: ids.doctor, day_of_week: d, start_time: "08:00", end_time: "17:00" })));
  originalBody = (await admin.from("notification_templates").select("body").eq("key", "booking_cancelled").single()).data!.body;
});

after(async () => {
  if (originalBody) await admin.from("notification_templates").update({ body: originalBody }).eq("key", "booking_cancelled");
  await admin.from("notification_logs").delete().eq("event_key", "test_message").like("destination_masked", "6281****9999");
  const b = ids.doctor ? (await admin.from("bookings").select("id").eq("doctor_id", ids.doctor)).data!.map((x) => x.id) : [];
  if (b.length) { await admin.from("payments").delete().in("booking_id", b); await admin.from("bookings").delete().in("id", b); }
  if (ids.doctor) await admin.from("doctors").delete().eq("id", ids.doctor);
  if (ids.service) await admin.from("services").delete().eq("id", ids.service);
  await admin.from("patients").delete().in("profile_id", userIds);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
  await browser?.close();
});

test("endpoint cron menolak tanpa/dengan secret salah", async () => {
  assert.equal((await cron()).status, 401);
  assert.equal((await cron("Bearer salah-salah-salah-salah")).status, 401);
});

test("worker memproses outbox; tanpa token tercatat SIMULASI, bukan terkirim", async () => {
  const p = await makeUser("PATIENT", "+6281299998888");
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email: p.email, password });
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 3);
  const r = await c.rpc("create_booking", { p_service_id: ids.service, p_doctor_id: ids.doctor, p_start: new Date(`${d.toISOString().slice(0, 10)}T10:00:00+07:00`).toISOString() });
  assert.ifError(r.error);
  ids.booking = (r.data as { booking_id: string }[])[0].booking_id;
  ids.patientEmail = p.email;

  assert.equal((await logStatus(ids.booking, "booking_created"))!.status, "PENDING");
  const res = await cron(`Bearer ${CRON}`);
  assert.equal(res.status, 200, await res.clone().text());
  const created = await logStatus(ids.booking, "booking_created");
  const confirmed = await logStatus(ids.booking, "booking_confirmed");
  const expected = SIMULATED ? "SIMULATED" : "SENT";
  assert.equal(created!.status, expected);
  assert.equal(confirmed!.status, expected, "layanan gratis langsung terkonfirmasi");
  assert.equal((await logStatus(ids.booking, "appointment_reminder_1d"))!.status, "PENDING", "pengingat menunggu jadwalnya");

  // dijalankan ulang → tidak ada pengiriman ganda
  const again = (await (await cron(`Bearer ${CRON}`)).json()) as { status: string; summary?: { claimed: number } };
  const { count } = await admin.from("notification_logs").select("id", { count: "exact", head: true }).eq("booking_id", ids.booking).in("status", ["SENT", "SIMULATED"]);
  assert.equal(count, 2);
  assert.equal(again.status, "SUCCEEDED");
});

test("pembatalan di UI langsung memproses notifikasi (after) tanpa menunggu cron", async () => {
  const page = await browser.newPage();
  await login(page, ids.patientEmail);
  await page.goto(`${BASE}/patient/bookings/${ids.booking}`);
  await page.getByRole("button", { name: "Batalkan booking" }).click();
  await page.getByRole("button", { name: "Ya, batalkan" }).click();
  await page.getByText("Booking dibatalkan.").waitFor();
  let status: string | undefined;
  for (let i = 0; i < 20 && (!status || status === "PENDING" || status === "PROCESSING"); i++) {
    await new Promise((r) => setTimeout(r, 500));
    status = (await logStatus(ids.booking, "booking_cancelled"))?.status;
  }
  assert.equal(status, SIMULATED ? "SIMULATED" : "SENT");
  assert.equal((await logStatus(ids.booking, "appointment_reminder_1d"))!.status, "SKIPPED");
  await page.close();
});

test("admin: template dengan variabel tidak dikenal ditolak; template valid tersimpan; kirim uji", async () => {
  const page = await browser.newPage();
  await login(page, (await makeUser("ADMIN")).email);
  await page.goto(`${BASE}/admin/whatsapp`);
  const box = page.locator("#body-booking_cancelled");
  const card = page.locator("form", { has: box });

  await box.fill("Halo {{patient_name}}, hasil {{diagnosis}}");
  await card.getByText(/Variabel tidak dikenal: \{\{diagnosis\}\}/).waitFor();
  assert.equal(await card.getByRole("button", { name: "Simpan template" }).isDisabled(), true);

  await box.fill(`Booking {{booking_code}} dibatalkan. E2E ${runId}`);
  assert.ok(await card.getByText(`Booking SK261207-1A2B3C dibatalkan. E2E ${runId}`).isVisible(), "pratinjau memakai data contoh");
  await card.getByRole("button", { name: "Simpan template" }).click();
  await card.getByText("Template disimpan.").waitFor();
  const saved = (await admin.from("notification_templates").select("body").eq("key", "booking_cancelled").single()).data!.body;
  assert.equal(saved, `Booking {{booking_code}} dibatalkan. E2E ${runId}`);

  await page.getByLabel("Nomor WhatsApp tujuan").fill("081200009999");
  await page.getByRole("button", { name: "Kirim uji" }).click();
  if (SIMULATED) {
    await page.getByText(/Mode simulasi: pesan TIDAK dikirim/).waitFor();
    await page.getByText("Simulasi (tidak dikirim)").first().waitFor();
  } else {
    await page.getByText(/diterima provider/).waitFor();
  }
  await page.close();
});
