"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { writeAudit } from "@/server/audit";
import { kickOutbox } from "@/server/notifications";
import { getWhatsAppProvider, normalizePhone } from "@/server/integrations/whatsapp/provider";
import { phoneSchema } from "@/lib/validations/auth";
import type { FormState } from "@/features/auth/form-state";
import { renderTemplate, SAMPLE_VALUES, validateTemplate } from "./template";

const fail = (message: string): FormState => ({ status: "error", message });

/** Batas offset pengingat (menit, negatif = sebelum appointment). */
const OFFSET_LIMITS: Record<string, [number, number]> = {
  appointment_reminder_1d: [-2880, -360],
  appointment_reminder_same_day: [-720, -15],
};

export async function saveTemplate(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = z.uuid().safeParse(fd.get("id"));
  const body = String(fd.get("body") ?? "").replace(/\r\n?/g, "\n");
  if (!id.success) return fail("Template tidak valid.");
  const issues = validateTemplate(body);
  if (issues.length) return { status: "error", message: issues.join(" "), fieldErrors: { body: issues }, values: { body } };

  const supabase = await createClient();
  const { data: before } = await supabase.from("notification_templates").select("key, body, is_active").eq("id", id.data).maybeSingle();
  if (!before) return fail("Template tidak ditemukan.");
  const isActive = fd.get("isActive") === "on";
  const { error } = await supabase.from("notification_templates").update({ body, is_active: isActive }).eq("id", id.data);
  if (error) return fail("Gagal menyimpan template.");
  await writeAudit({ actorId: actor.id, action: "notification.template.update", entityType: "notification_templates", entityId: id.data, before, after: { body, is_active: isActive } });
  refresh();
  return { status: "success", message: "Template disimpan." };
}

export async function saveRule(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const eventKey = String(fd.get("eventKey") ?? "");
  const isEnabled = fd.get("isEnabled") === "on";
  const limits = OFFSET_LIMITS[eventKey];
  let offset: number | null = null;
  if (limits) {
    // Input dalam jam/menit sebelum appointment → disimpan sebagai menit negatif.
    const minutesBefore = Number(fd.get("minutesBefore"));
    if (!Number.isInteger(minutesBefore)) return fail("Waktu pengingat harus bilangan bulat (menit).");
    offset = -minutesBefore;
    if (offset < limits[0] || offset > limits[1]) {
      return fail(`Waktu pengingat harus antara ${-limits[1]} dan ${-limits[0]} menit sebelum appointment.`);
    }
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notification_rules")
    .update({ is_enabled: isEnabled, ...(limits ? { offset_minutes: offset } : {}) })
    .eq("event_key", eventKey)
    .select("id")
    .maybeSingle();
  if (error || !data) return fail("Gagal menyimpan aturan.");
  await writeAudit({ actorId: actor.id, action: "notification.rule.update", entityType: "notification_rules", entityId: data.id, after: { eventKey, isEnabled, offset } });
  refresh();
  return {
    status: "success",
    message: limits ? "Aturan disimpan. Berlaku untuk pengingat yang dijadwalkan setelah perubahan ini." : "Aturan disimpan.",
  };
}

export async function retryNotification(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return fail("Permintaan tidak valid.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("retry_notification", { p_id: id.data });
  if (error) return fail(error.message === "INVALID_STATUS" ? "Hanya notifikasi gagal yang dapat dikirim ulang." : "Gagal mengantrekan ulang.");
  await writeAudit({ actorId: actor.id, action: "notification.retry", entityType: "notification_logs", entityId: id.data });
  kickOutbox();
  refresh();
  return { status: "success", message: "Dijadwalkan untuk dikirim ulang." };
}

/** Kirim pesan uji (data contoh) ke nomor tertentu. Hanya ADMIN; dibatasi 5 per 10 menit. */
export async function sendTestMessage(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const phone = phoneSchema.safeParse(String(fd.get("phone") ?? ""));
  const templateKey = String(fd.get("templateKey") ?? "");
  const values = { phone: String(fd.get("phone") ?? "") };
  if (!phone.success) return { status: "error", fieldErrors: { phone: ["Nomor tidak valid."] }, values };
  const to = normalizePhone(phone.data);
  if (!to) return { status: "error", fieldErrors: { phone: ["Nomor tidak valid."] }, values };

  const db = createAdminClient();
  const since = new Date(Date.now() - 10 * 60e3).toISOString();
  const { count } = await db.from("notification_logs").select("id", { count: "exact", head: true }).eq("event_key", "test_message").gte("created_at", since);
  if ((count ?? 0) >= 5) return fail("Batas pesan uji tercapai (5 per 10 menit). Coba lagi nanti.");

  const { data: tpl } = await db.from("notification_templates").select("key, body").eq("key", templateKey).maybeSingle();
  if (!tpl) return fail("Template tidak ditemukan.");

  const provider = getWhatsAppProvider();
  const result = await provider.send({ to, message: `[UJI] ${renderTemplate(tpl.body, SAMPLE_VALUES)}` });
  const status = { SENT: "SENT", SIMULATED: "SIMULATED", RETRY: "PERMANENT_FAILURE", FAIL: "PERMANENT_FAILURE" }[result.outcome] as "SENT" | "SIMULATED" | "PERMANENT_FAILURE";
  await db.from("notification_logs").insert({
    channel: "whatsapp",
    template_key: tpl.key,
    event_key: "test_message",
    destination_masked: `${to.slice(0, 4)}****${to.slice(-4)}`,
    idempotency_key: `test:${randomUUID()}`,
    status,
    attempt_count: 1,
    provider: provider.name,
    provider_message_id: "providerMessageId" in result ? (result.providerMessageId ?? null) : null,
    last_error: "error" in result ? result.error : null,
    sent_at: status === "PERMANENT_FAILURE" ? null : new Date().toISOString(),
  });
  await writeAudit({ actorId: actor.id, action: "notification.test_send", entityType: "notification_templates", entityId: tpl.key, after: { outcome: result.outcome } });
  refresh();
  if (result.outcome === "SENT") return { status: "success", message: "Pesan uji diterima provider (masuk antrean pengiriman)." };
  if (result.outcome === "SIMULATED") return { status: "success", message: "Mode simulasi: pesan TIDAK dikirim karena token WhatsApp belum dikonfigurasi. Tercatat di log." };
  return fail(`Provider menolak pesan: ${result.error}`);
}

export async function checkProviderStatus(): Promise<{ ok: boolean; detail: string; provider: string; simulated: boolean }> {
  await requireRole(["ADMIN"]);
  const p = getWhatsAppProvider();
  const s = await p.status();
  return { ...s, provider: p.name, simulated: p.simulated };
}
