/**
 * E2E CMS dengan browser sungguhan (Chrome terpasang + playwright-core).
 * Prasyarat: `npm run build && npx next start -p 3123` berjalan.
 *   npm run test:e2e
 * Membuat user uji sementara dan mengembalikan halaman "tentang" ke kondisi semula.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium, type Browser, type Page } from "playwright-core";
import { createClient } from "@supabase/supabase-js";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3123";
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false },
});
const runId = randomUUID().slice(0, 8);
const password = `E2e!${randomUUID()}`;
const userIds: string[] = [];
let browser: Browser;
let original: { content_json: unknown; status: "DRAFT" | "PUBLISHED"; title: string } | null = null;

async function makeUser(role: "ADMIN" | "RECEPTIONIST") {
  const email = `rls-test-e2e-${runId}-${role.toLowerCase()}-${userIds.length}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, app_metadata: { app_role: role }, user_metadata: { full_name: `E2E ${role}` },
  });
  if (error) throw error;
  userIds.push(data.user.id);
  return email;
}

async function login(page: Page, email: string) {
  await page.goto(`${BASE}/masuk`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Kata sandi").fill(password);
  await page.getByRole("button", { name: "Masuk" }).click();
}

before(async () => {
  const { data } = await admin.from("site_pages").select("content_json, status, title").eq("slug", "tentang").single();
  original = data;
  browser = await chromium.launch({ channel: "chrome", headless: true });
});

after(async () => {
  if (original) await admin.from("site_pages").update(original).eq("slug", "tentang");
  await admin.from("faqs").delete().like("question", `E2E ${runId}%`);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
  await browser?.close();
});

test("admin mengedit & mempublikasikan halaman, lalu tampil di website publik", async () => {
  const email = await makeUser("ADMIN");
  const page = await browser.newPage();
  const dialogs: string[] = [];
  page.on("dialog", (d) => { dialogs.push(d.message()); void d.dismiss(); });

  await login(page, email);
  await page.waitForURL(`${BASE}/admin`);

  await page.goto(`${BASE}/admin/cms/pages`);
  await page.getByRole("row", { name: /Tentang Klinik/ }).getByRole("link", { name: "Ubah" }).click();
  await page.waitForURL(/\/admin\/cms\/pages\/[0-9a-f-]+$/);

  const marker = `Penanda E2E ${runId}`;
  await page.getByLabel("Konten").fill(`## ${marker}\n\nParagraf uji.\n\n<script>alert("xss")</script>`);
  await page.getByRole("tab", { name: "Pratinjau" }).click();
  assert.ok(await page.getByRole("heading", { name: marker }).isVisible(), "pratinjau menampilkan heading");
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await page.getByText("Perubahan disimpan.").waitFor();

  const publish = page.getByRole("button", { name: "Publikasikan" });
  if (await publish.isVisible()) {
    await publish.click();
    await page.getByText("Halaman dipublikasikan.").waitFor();
  }

  const pub = await browser.newPage();
  pub.on("dialog", (d) => { dialogs.push(d.message()); void d.dismiss(); });
  await pub.goto(`${BASE}/tentang`);
  await pub.getByRole("heading", { name: marker }).waitFor({ timeout: 10_000 });
  assert.ok(await pub.getByText('<script>alert("xss")</script>').isVisible(), "skrip tampil sebagai teks");
  assert.deepEqual(dialogs, [], "tidak ada skrip yang tereksekusi");
});

test("FAQ yang dipublikasikan tampil di /faq", async () => {
  const page = await browser.newPage();
  await login(page, await makeUser("ADMIN"));
  await page.waitForURL(`${BASE}/admin`);
  await page.goto(`${BASE}/admin/cms/faq`);
  const question = `E2E ${runId} jam buka?`;
  await page.getByLabel("Pertanyaan").first().fill(question);
  await page.getByLabel("Jawaban").first().fill("Setiap hari kerja.");
  await page.getByLabel("Tampilkan di website").first().check();
  await page.getByRole("button", { name: "Tambah FAQ" }).click();
  await page.getByText("FAQ ditambahkan.").or(page.getByText(question, { exact: true }).first()).first().waitFor();

  await page.goto(`${BASE}/faq`);
  await page.getByText(question, { exact: true }).waitFor({ timeout: 10_000 });
});

test("resepsionis tidak dapat membuka CMS", async () => {
  const page = await browser.newPage();
  await login(page, await makeUser("RECEPTIONIST"));
  await page.waitForURL(`${BASE}/admin`);
  await page.goto(`${BASE}/admin/cms/faq`);
  await page.waitForURL(`${BASE}/admin`, { timeout: 10_000 });
  assert.equal(await page.getByRole("button", { name: "Tambah FAQ" }).count(), 0);
});
