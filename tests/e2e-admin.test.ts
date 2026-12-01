/**
 * E2E Fase 8: menu per role, aturan (validasi server + audit), pengguna & role, pasien walk-in,
 * pencatatan bayar di klinik, dashboard. Prasyarat: server DRY-RUN berjalan (lihat README).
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
let browser: Browser;
let adminPage: Page;
let originalExpiry: unknown;

async function makeUser(role: "ADMIN" | "RECEPTIONIST") {
  const email = `rls-test-e2e-adm-${runId}-${role.toLowerCase()}-${userIds.length}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { app_role: role }, user_metadata: { full_name: `E2E ${role}` } });
  if (error) throw error;
  userIds.push(data.user.id);
  return email;
}
async function login(page: Page, email: string, pw = password) {
  await page.goto(`${BASE}/masuk`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Kata sandi").fill(pw);
  await page.getByRole("button", { name: "Masuk" }).click();
}
const navLinks = async (page: Page) =>
  (await page.getByRole("navigation", { name: "Navigasi Panel Admin" }).first().getByRole("link").allTextContents()).map((t) => t.trim());

before(async () => {
  browser = await chromium.launch({ channel: "chrome" });
  await assertServerDryRun(browser, BASE); // bayar di klinik memicu notifikasi WhatsApp
  originalExpiry = (await admin.from("clinic_rules").select("value_json").eq("key", "pending_payment_expiry_minutes").single()).data!.value_json;
  adminPage = await browser.newPage();
  await login(adminPage, await makeUser("ADMIN"));
  await adminPage.waitForURL(`${BASE}/admin`);
});

after(async () => {
  await admin.from("clinic_rules").update({ value_json: originalExpiry as number }).eq("key", "pending_payment_expiry_minutes");
  if (ids.booking) { await admin.from("payments").delete().eq("booking_id", ids.booking); await admin.from("bookings").delete().eq("id", ids.booking); }
  if (ids.doctor) await admin.from("doctors").delete().eq("id", ids.doctor);
  if (ids.service) await admin.from("services").delete().eq("id", ids.service);
  await admin.from("patients").delete().like("full_name", `E2E Walkin ${runId}%`);
  const { data: u } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const created = u.users.filter((x) => x.email?.startsWith(`rls-test-e2e-staff-${runId}`)).map((x) => x.id);
  const all = [...userIds, ...created];
  await admin.from("audit_logs").delete().in("actor_profile_id", all);
  for (const id of all) await admin.auth.admin.deleteUser(id);
  await browser?.close();
});

test("resepsionis: dashboard tampil, menu admin tersembunyi, URL admin ditolak server", async () => {
  const page = await browser.newPage();
  await login(page, await makeUser("RECEPTIONIST"));
  await page.waitForURL(`${BASE}/admin`);
  await page.getByText("Appointment hari ini", { exact: true }).waitFor();
  await page.getByRole("navigation", { name: "Navigasi Panel Admin" }).first().getByRole("link", { name: "Pasien" }).waitFor();
  const links = await navLinks(page);
  assert.ok(links.includes("Booking") && links.includes("Pembayaran"));
  for (const hidden of ["Aturan", "Pengguna", "Audit Log", "Website CMS", "WhatsApp"]) assert.ok(!links.includes(hidden), `${hidden} tersembunyi`);
  await page.goto(`${BASE}/admin/rules`);
  await page.waitForURL(`${BASE}/admin`);
  await page.close();
});

test("admin: aturan divalidasi di server, disimpan, dan tercatat di audit log", async () => {
  await adminPage.goto(`${BASE}/admin/rules?tab=booking`);
  await adminPage.locator("form", { has: adminPage.getByRole("button", { name: "Simpan aturan" }) }).evaluate((f) => f.setAttribute("novalidate", ""));
  const expiry = adminPage.getByLabel("Batas waktu pembayaran");
  await expiry.fill("2");
  await adminPage.getByRole("button", { name: "Simpan aturan" }).click();
  await adminPage.getByText("Batas waktu pembayaran minimal 5.").waitFor();

  const next = Number(originalExpiry) === 45 ? 40 : 45;
  await expiry.fill(String(next));
  await adminPage.getByText(`maksimal ${next} menit`).waitFor(); // teks dampak diperbarui
  await adminPage.getByRole("button", { name: "Simpan aturan" }).click();
  await adminPage.getByText(/Aturan disimpan \(1 perubahan\)/).waitFor();
  const saved = (await admin.from("clinic_rules").select("value_json").eq("key", "pending_payment_expiry_minutes").single()).data!;
  assert.equal(saved.value_json, next);
  const audit = await admin.from("audit_logs").select("before_json, after_json").eq("action", "rules.update").order("created_at", { ascending: false }).limit(1).single();
  assert.deepEqual(audit.data!.after_json, { pending_payment_expiry_minutes: next });

  await expiry.fill(String(originalExpiry));
  await adminPage.getByRole("button", { name: "Simpan aturan" }).click();
  await adminPage.getByText(/Aturan disimpan/).waitFor();
});

test("admin: buat akun staf, akun dapat login, lalu dinonaktifkan dan tidak dapat login", async () => {
  const email = `rls-test-e2e-staff-${runId}@example.com`;
  await adminPage.goto(`${BASE}/admin/users`);
  await adminPage.getByLabel("Nama").fill("E2E Staf Baru");
  await adminPage.getByLabel("Email").fill(email);
  await adminPage.getByLabel("Role").first().selectOption("RECEPTIONIST");
  await adminPage.getByRole("button", { name: "Buat akun" }).click();
  // Pesan sukses (bukan teks bantuan statis di bawah form yang juga memuat "Kata sandi sementara").
  const msg = adminPage.getByText(/^Akun RECEPTIONIST dibuat untuk/);
  await msg.waitFor();
  const tempPassword = (await msg.textContent())!.split(": ").at(-1)!.trim();

  const staff = await browser.newPage();
  await login(staff, email, tempPassword);
  await staff.waitForURL(`${BASE}/admin`);
  await staff.close();

  await adminPage.reload();
  const row = adminPage.getByRole("row", { name: new RegExp(email) });
  await row.getByRole("button", { name: "Nonaktifkan" }).click();
  await adminPage.getByRole("dialog").getByRole("button", { name: "Nonaktifkan" }).click();
  await adminPage.getByText("Akun dinonaktifkan dan tidak dapat masuk.").waitFor();

  const again = await browser.newPage();
  await login(again, email, tempPassword);
  await again.getByText(/Email atau kata sandi salah|Akun tidak aktif/).waitFor();
  assert.ok(again.url().includes("/masuk"));
  await again.close();
});

test("admin tidak dapat mengubah role/menonaktifkan dirinya sendiri", async () => {
  await adminPage.goto(`${BASE}/admin/users?role=ADMIN`);
  const me = adminPage.getByRole("row", { name: /Anda/ });
  assert.equal(await me.getByRole("button", { name: "Nonaktifkan" }).count(), 0);
  assert.equal(await me.getByRole("combobox", { name: "Role" }).count(), 0);
});

test("pasien walk-in: daftar, cari, lalu catat bayar di klinik pada booking-nya", async () => {
  await adminPage.goto(`${BASE}/admin/patients/new`);
  await adminPage.getByLabel("Nama lengkap").fill(`E2E Walkin ${runId}`);
  await adminPage.getByLabel("Nomor WhatsApp").fill("081277788899");
  await adminPage.getByRole("button", { name: "Daftarkan pasien" }).click();
  await adminPage.waitForURL(/\/admin\/patients\/[0-9a-f-]{36}$/);
  const patientId = adminPage.url().split("/").pop()!;

  await adminPage.goto(`${BASE}/admin/patients?q=${encodeURIComponent(`Walkin ${runId}`)}`);
  await adminPage.getByText(`E2E Walkin ${runId}`).waitFor();

  // Booking bayar-di-klinik terkonfirmasi untuk pasien ini (dibuat langsung)
  const svc = await admin.from("services").insert({ name: `E2E Onsite ${runId}`, slug: `e2e-onsite-${runId}`, duration_minutes: 30, price: 90000 }).select("id").single();
  const doc = await admin.from("doctors").insert({ full_name: `dr. E2E Onsite ${runId}`, specialty: "Uji" }).select("id").single();
  ids.service = svc.data!.id; ids.doctor = doc.data!.id;
  const start = new Date(Date.now() + 48 * 3600e3); start.setUTCSeconds(0, 0);
  const code = `SK000000-${runId.slice(0, 6).toUpperCase()}`;
  const b = await admin.from("bookings").insert({
    booking_code: code, patient_id: patientId, doctor_id: ids.doctor, service_id: ids.service, appointment_start: start.toISOString(),
    appointment_end: new Date(start.getTime() + 30 * 60e3).toISOString(), status: "CONFIRMED", price_snapshot: 90000,
  }).select("id").single();
  ids.booking = b.data!.id;
  await admin.from("payments").insert({ booking_id: ids.booking, gateway: "onsite", gateway_order_id: `${code}-1`, amount: 90000, payment_type: "ONSITE", status: "UNPAID" });

  await adminPage.goto(`${BASE}/admin/bookings/${ids.booking}`);
  await adminPage.getByRole("button", { name: "Catat lunas di klinik" }).click();
  await adminPage.getByRole("dialog").getByRole("button", { name: "Catat lunas" }).click();
  await adminPage.getByText("Pembayaran di klinik dicatat lunas.").waitFor();
  await adminPage.goto(`${BASE}/admin/payments?q=${encodeURIComponent(code)}`);
  await adminPage.getByRole("row", { name: new RegExp(code) }).getByText("Lunas").waitFor();
});

test("dashboard & audit log tampil untuk admin", async () => {
  await adminPage.goto(`${BASE}/admin`);
  await adminPage.getByText("Pendapatan terkumpul (bulan ini)").waitFor();
  await adminPage.goto(`${BASE}/admin/audit-logs`);
  await adminPage.getByText("payment.onsite_paid").first().waitFor();
});
