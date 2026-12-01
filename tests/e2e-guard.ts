/**
 * Pengaman E2E: tes yang membuat booking untuk pasien bernomor rekaan memicu worker WhatsApp.
 * Hentikan sebelum membuat data apa pun bila server TIDAK dalam mode simulasi
 * (jalankan server uji dengan WHATSAPP_DRY_RUN=true).
 */
import { randomUUID } from "node:crypto";
import type { Browser } from "playwright-core";
import { createClient } from "@supabase/supabase-js";

export async function assertServerDryRun(browser: Browser, base: string): Promise<void> {
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const password = `Grd!${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({
    email: `rls-test-guard-${randomUUID().slice(0, 8)}@example.com`, password, email_confirm: true, app_metadata: { app_role: "ADMIN" },
  });
  if (error) throw error;
  const page = await browser.newPage();
  try {
    await page.goto(`${base}/masuk`);
    await page.getByLabel("Email").fill(data.user.email!);
    await page.getByLabel("Kata sandi").fill(password);
    await page.getByRole("button", { name: "Masuk" }).click();
    await page.waitForURL(`${base}/admin`);
    await page.goto(`${base}/admin/whatsapp`);
    const label = (await page.getByText(/^Provider:/).textContent())?.trim();
    if (label !== "Provider: Mode simulasi") {
      throw new Error(`Server tidak dalam mode simulasi (${label}). Jalankan server uji dengan WHATSAPP_DRY_RUN=true.`);
    }
  } finally {
    await page.close();
    await admin.auth.admin.deleteUser(data.user.id);
  }
}
