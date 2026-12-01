/**
 * E2E Fase 5: alur booking pasien (wizard → detail → reschedule → batal) dan
 * alur operasional (admin check-in → dokter mulai → selesai) dengan browser sungguhan.
 * Prasyarat: server BARU dijalankan (lihat README). Katalog uji dibuat langsung lewat service role
 * sehingga tidak meng-invalidasi cache publik seperti aksi admin; server yang sudah lama berjalan
 * dapat menyajikan katalog dari cache dan tidak menampilkan dokter uji. Data uji dihapus di akhir.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium, type Browser, type Page } from "playwright-core";
import { assertServerDryRun } from "./e2e-guard.ts";
import { createClient } from "@supabase/supabase-js";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3123";
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const runId = randomUUID().slice(0, 8);
const password = `E2e!${randomUUID()}`;
const userIds: string[] = [];
const ids: Record<string, string> = {};
const serviceSlug = `e2e-bk-${runId}`;
const doctorName = `dr. E2E Booking ${runId}`;
let browser: Browser;

async function makeUser(role: "PATIENT" | "ADMIN" | "DOCTOR", phone?: string) {
  const email = `rls-test-e2e-bk-${runId}-${role.toLowerCase()}${role === "PATIENT" ? `-${userIds.length}` : ""}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
    app_metadata: role === "PATIENT" ? {} : { app_role: role },
    user_metadata: { full_name: `E2E ${role} ${runId}`, ...(phone ? { phone } : {}) },
  });
  if (error) throw error;
  userIds.push(data.user.id);
  return { email, id: data.user.id };
}

async function login(page: Page, email: string, next?: string) {
  await page.goto(`${BASE}/masuk${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Kata sandi").fill(password);
  await page.getByRole("button", { name: "Masuk" }).click();
}

const jakartaHour = () => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false }).format(new Date()));

before(async () => {
  browser = await chromium.launch({ channel: "chrome" });
  await assertServerDryRun(browser, BASE); // jangan kirim WhatsApp sungguhan ke nomor rekaan
  const svc = await admin.from("services").insert({ name: `E2E Konsultasi ${runId}`, slug: serviceSlug, duration_minutes: 30, price: 150000 }).select("id").single();
  assert.ifError(svc.error);
  ids.service = svc.data!.id;
  ids.doctorUser = (await makeUser("DOCTOR")).id;
  const doc = await admin.from("doctors").insert({ full_name: doctorName, specialty: "Dokter Umum", profile_id: ids.doctorUser }).select("id").single();
  assert.ifError(doc.error);
  ids.doctor = doc.data!.id;
  await admin.from("doctor_services").insert({ doctor_id: ids.doctor, service_id: ids.service });
  const sched = await admin.from("doctor_schedules").insert(
    [0, 1, 2, 3, 4, 5, 6].map((d) => ({ doctor_id: ids.doctor, day_of_week: d, start_time: "08:00", end_time: "17:00", slot_interval_minutes: 30 })),
  );
  assert.ifError(sched.error);
});

after(async () => {
  const { data: bks } = await admin.from("bookings").select("id").eq("doctor_id", ids.doctor);
  const bIds = (bks ?? []).map((b) => b.id);
  if (bIds.length) {
    await admin.from("payments").delete().in("booking_id", bIds);
    await admin.from("bookings").delete().in("id", bIds);
  }
  if (ids.doctor) await admin.from("doctors").delete().eq("id", ids.doctor);
  await admin.from("services").delete().eq("slug", serviceSlug);
  await admin.from("patients").delete().in("profile_id", userIds);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
  await browser?.close();
});

test("pengunjung anonim diminta masuk pada langkah data pasien", async () => {
  const page = await browser.newPage();
  await page.goto(`${BASE}/booking?layanan=${serviceSlug}`);
  await page.getByLabel(new RegExp(doctorName)).check();
  await page.getByRole("button", { name: "Lanjut" }).click();
  await page.getByRole("radio").filter({ hasText: /^\d{2}\.\d{2}$/ }).first().click();
  await page.getByRole("button", { name: "Lanjut" }).click();
  const loginLink = page.getByRole("link", { name: "Masuk", exact: true }).last();
  await loginLink.waitFor();
  const href = await loginLink.getAttribute("href");
  assert.match(decodeURIComponent(href!), /\/booking\?layanan=.*&dokter=.*&mulai=/, "pilihan dipertahankan di URL kembali");
  await page.close();
});

test("pasien membuat booking DP, menjadwalkan ulang, lalu membatalkan", async () => {
  const { email } = await makeUser("PATIENT", "+6281299990000");
  const page = await browser.newPage();
  await login(page, email, `/booking?layanan=${serviceSlug}`);
  await page.waitForURL(/\/booking\?layanan=/);

  // Langkah 2: dokter
  await page.getByLabel(new RegExp(doctorName)).check();
  await page.getByRole("button", { name: "Lanjut" }).click();

  // Langkah 3: tanggal besok + slot pertama
  await page.getByRole("radiogroup", { name: "Tanggal" }).getByRole("radio").nth(1).click();
  const firstSlot = page.getByRole("radiogroup", { name: /Jam tersedia/ }).getByRole("radio").first();
  await firstSlot.waitFor();
  const slotText = (await firstSlot.textContent())!;
  await firstSlot.click();
  await page.getByRole("button", { name: "Lanjut" }).click();

  // Langkah 4: data pasien dari akun
  await page.getByText("+6281299990000").waitFor();
  await page.getByRole("button", { name: "Lanjut" }).click();

  // Langkah 5: tinjau & DP
  await page.getByText("Rp 150.000").first().waitFor();
  await page.getByLabel(/Bayar DP online/).check();
  await page.getByRole("button", { name: "Konfirmasi booking" }).click();

  await page.waitForURL(/\/patient\/bookings\/[0-9a-f-]{36}\?baru=1$/);
  await page.getByText("Booking berhasil dibuat").waitFor();
  await page.getByText("Menunggu Pembayaran").first().waitFor();
  assert.ok(await page.getByText("Rp 75.000").isVisible(), "DP 50% dihitung server");
  assert.ok(await page.getByText(new RegExp(slotText.replace(".", "\\."))).first().isVisible());

  // Reschedule
  await page.getByRole("button", { name: "Jadwalkan ulang" }).click();
  await page.getByRole("radiogroup", { name: "Tanggal" }).getByRole("radio").nth(2).click();
  await page.getByRole("radiogroup", { name: /Jam tersedia/ }).getByRole("radio").nth(1).click();
  await page.getByRole("button", { name: /^Pindahkan ke/ }).click();
  await page.getByText("Jadwal booking berhasil diubah.").waitFor();
  await page.getByText("Dijadwalkan ulang", { exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Jadwalkan ulang" }).count(), 0, "batas reschedule (1) tercapai");

  // Batal
  await page.getByRole("button", { name: "Batalkan booking" }).click();
  await page.getByLabel("Alasan (opsional)").fill("Uji E2E");
  await page.getByRole("button", { name: "Ya, batalkan" }).click();
  await page.getByText("Booking dibatalkan.").waitFor();
  await page.getByText("Dibatalkan").first().waitFor();
  await page.getByText("Uji E2E").waitFor();

  const { data } = await admin.from("bookings").select("status, reschedule_count, price_snapshot").eq("doctor_id", ids.doctor).eq("status", "CANCELLED").single();
  assert.equal(data!.reschedule_count, 1);
  assert.equal(Number(data!.price_snapshot), 150000);
  await page.close();
});

test("admin check-in → dokter mulai & selesai", async (t) => {
  if (jakartaHour() >= 22) return t.skip("appointment hari ini +1 jam melewati tengah malam WIB");

  // Booking terkonfirmasi hari ini (dibuat langsung untuk menguji alur operasional)
  const patient = await makeUser("PATIENT", "+6281299990001");
  const p = await admin.from("patients").select("id").eq("profile_id", patient.id).single();
  const start = new Date(Date.now() + 60 * 60e3);
  start.setUTCSeconds(0, 0);
  const code = `SK000000-${runId.slice(0, 6).toUpperCase()}`; // format kode asli: SK + YYMMDD + "-" + 6 hex
  const ins = await admin.from("bookings").insert({
    booking_code: code, patient_id: p.data!.id, doctor_id: ids.doctor, service_id: ids.service,
    appointment_start: start.toISOString(), appointment_end: new Date(start.getTime() + 30 * 60e3).toISOString(),
    status: "CONFIRMED", price_snapshot: 150000,
  }).select("id").single();
  assert.ifError(ins.error);

  const adminPage = await browser.newPage();
  await login(adminPage, (await makeUser("ADMIN")).email);
  await adminPage.waitForURL(`${BASE}/admin`);
  await adminPage.goto(`${BASE}/admin/bookings?q=${encodeURIComponent(code)}`);
  await adminPage.getByRole("link", { name: code }).click();
  await adminPage.getByRole("button", { name: "Check-in pasien" }).click();
  await adminPage.getByText("Status booking diperbarui.").waitFor();
  await adminPage.getByText("Check-in").first().waitFor();
  assert.equal(await adminPage.getByRole("button", { name: "Check-in pasien" }).count(), 0);

  const docPage = await browser.newPage();
  const docEmail = `rls-test-e2e-bk-${runId}-doctor@example.com`;
  await login(docPage, docEmail);
  await docPage.waitForURL(`${BASE}/doctor`);
  await docPage.getByRole("link", { name: new RegExp(code) }).click();
  await docPage.getByRole("button", { name: "Mulai layanan" }).click();
  await docPage.getByText("Status booking diperbarui.").waitFor();
  await docPage.getByRole("button", { name: "Tandai selesai" }).click();
  await docPage.getByText("Selesai").first().waitFor();

  const h = await admin.from("booking_status_history").select("to_status").eq("booking_id", ins.data!.id).order("created_at");
  assert.deepEqual(h.data!.map((r) => r.to_status), ["CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED"]);
  const audit = await admin.from("audit_logs").select("action").eq("entity_id", ins.data!.id);
  assert.deepEqual(audit.data!.map((r) => r.action).sort(), ["booking.checked_in", "booking.completed", "booking.in_progress"]);
});
