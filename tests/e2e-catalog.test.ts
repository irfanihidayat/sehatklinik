/**
 * E2E Fase 4: admin mengelola layanan, dokter, jadwal & pengecualian; website publik mengikuti.
 * Prasyarat: server berjalan (lihat README). Data uji dihapus di akhir.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium, type Browser, type Page } from "playwright-core";
import { createClient } from "@supabase/supabase-js";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3123";
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const runId = randomUUID().slice(0, 8);
const password = `E2e!${randomUUID()}`;
const serviceName = `E2E Layanan ${runId}`;
const serviceSlug = `e2e-layanan-${runId}`;
const doctorName = `dr. E2E ${runId}`;
let userId = "";
let browser: Browser;
let page: Page;
let doctorId = "";

before(async () => {
  const email = `rls-test-e2e-cat-${runId}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { app_role: "ADMIN" } });
  if (error) throw error;
  userId = data.user.id;
  browser = await chromium.launch({ channel: "chrome" });
  page = await browser.newPage();
  await page.goto(`${BASE}/masuk`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Kata sandi").fill(password);
  await page.getByRole("button", { name: "Masuk" }).click();
  await page.waitForURL(`${BASE}/admin`);
});

after(async () => {
  const { data: d } = await admin.from("doctors").select("id").eq("full_name", doctorName);
  for (const row of d ?? []) {
    await admin.from("schedule_exceptions").delete().eq("doctor_id", row.id);
    await admin.from("doctors").delete().eq("id", row.id); // cascade jadwal, relasi, doctor_private
  }
  await admin.from("services").delete().eq("slug", serviceSlug);
  if (userId) await admin.auth.admin.deleteUser(userId);
  await browser?.close();
});

/** Hari Senin berikutnya (≥ 7 hari ke depan) dalam format YYYY-MM-DD. */
function nextMonday(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 7 + ((8 - d.getUTCDay()) % 7));
  return d.toISOString().slice(0, 10);
}

test("admin membuat layanan", async () => {
  await page.goto(`${BASE}/admin/services/new`);
  await page.getByLabel("Nama layanan").fill(serviceName);
  await page.getByLabel("Slug (alamat)").fill(serviceSlug);
  await page.getByLabel("Durasi (menit)").fill("30");
  await page.getByLabel("Tarif (Rp)").fill("175000");
  await page.getByRole("button", { name: "Buat layanan" }).click();
  await page.waitForURL(/\/admin\/services\/[0-9a-f-]{36}$/);
  await page.getByRole("heading", { name: serviceName }).waitFor();
});

test("validasi server: tarif negatif ditolak", async () => {
  await page.goto(`${BASE}/admin/services/new`);
  await page.getByLabel("Nama layanan").fill("x");
  await page.getByLabel("Slug (alamat)").fill(`e2e-neg-${runId}`);
  await page.getByLabel("Tarif (Rp)").fill("-5");
  // lewati validasi browser agar validasi server yang diuji
  await page.locator("form").last().evaluate((f) => f.setAttribute("novalidate", ""));
  await page.getByRole("button", { name: "Buat layanan" }).click();
  await page.getByText("Tarif tidak boleh negatif.").waitFor();
});

test("admin menambah dokter yang menangani layanan", async () => {
  await page.goto(`${BASE}/admin/doctors/new`);
  await page.getByLabel("Nama lengkap & gelar").fill(doctorName);
  await page.getByLabel("Spesialisasi").fill("Dokter Umum");
  await page.getByLabel(serviceName).check();
  await page.getByRole("button", { name: "Tambah dokter" }).click();
  await page.waitForURL(/\/admin\/doctors\/[0-9a-f-]{36}$/);
  doctorId = page.url().split("/").pop()!;
});

test("jadwal mingguan: tambah & tolak jadwal bentrok", async () => {
  await page.goto(`${BASE}/admin/schedules/${doctorId}`);
  await page.getByLabel("Hari", { exact: true }).selectOption("1");
  await page.getByLabel("Jam mulai (WIB)").first().fill("08:00");
  await page.getByLabel("Jam selesai (WIB)").first().fill("12:00");
  await page.getByRole("button", { name: "Tambah jadwal" }).click();
  await page.getByText("Jadwal ditambahkan.").waitFor();
  await page.getByText("08.00–12.00 WIB").waitFor();

  await page.getByLabel("Hari", { exact: true }).selectOption("1");
  await page.getByLabel("Jam mulai (WIB)").first().fill("11:00");
  await page.getByLabel("Jam selesai (WIB)").first().fill("13:00");
  await page.getByRole("button", { name: "Tambah jadwal" }).click();
  await page.getByText(/Bentrok dengan jadwal Senin 08\.00–12\.00/).waitFor();
});

test("pengecualian: libur sepanjang hari", async () => {
  await page.getByLabel("Tanggal").fill(nextMonday());
  await page.getByLabel("Keterangan (opsional)").fill("Cuti E2E");
  await page.getByRole("button", { name: "Simpan pengecualian" }).click();
  await page.getByText("Pengecualian disimpan.").waitFor();
  await page.getByText("Cuti E2E").waitFor();
});

test("website publik menampilkan dokter, layanan, dan jadwal", async () => {
  const pub = await browser.newPage();
  await pub.goto(`${BASE}/layanan/${serviceSlug}`);
  await pub.getByText(doctorName).waitFor({ timeout: 10_000 });
  await pub.goto(`${BASE}/dokter/${doctorId}`);
  await pub.getByRole("heading", { name: doctorName }).waitFor();
  assert.ok(await pub.getByText("08.00–12.00").isVisible());
  assert.ok(await pub.getByText("Senin").isVisible());
  await pub.close();
});

test("menonaktifkan dokter menyembunyikannya dari website", async () => {
  await page.goto(`${BASE}/admin/doctors/${doctorId}`);
  await page.getByRole("button", { name: "Nonaktifkan" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Nonaktifkan" }).click();
  await page.getByText(/Dokter dinonaktifkan/).waitFor();

  const pub = await browser.newPage();
  await pub.goto(`${BASE}/layanan/${serviceSlug}`);
  await pub.getByText("Belum ada dokter aktif untuk layanan ini.").waitFor({ timeout: 10_000 });
  await pub.goto(`${BASE}/dokter/${doctorId}`);
  await pub.getByText("Halaman tidak ditemukan").waitFor();
  await pub.close();
});
