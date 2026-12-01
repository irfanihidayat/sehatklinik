import "server-only";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type NotificationStatus = Database["public"]["Enums"]["notification_status"];

export async function listTemplatesWithRules() {
  await requireRole(["ADMIN"]);
  const supabase = await createClient();
  const [t, r] = await Promise.all([
    supabase.from("notification_templates").select("id, key, name, body, is_active").order("created_at"),
    supabase.from("notification_rules").select("event_key, is_enabled, offset_minutes, template_id"),
  ]);
  if (t.error) throw new Error(t.error.message);
  return (t.data ?? []).map((tpl) => ({ ...tpl, rule: (r.data ?? []).find((x) => x.template_id === tpl.id) ?? null }));
}

export async function listNotificationLogs(status: NotificationStatus | undefined, page: number) {
  await requireRole(["ADMIN"]);
  const supabase = await createClient();
  let q = supabase
    .from("notification_logs")
    .select("id, created_at, scheduled_for, sent_at, template_key, event_key, destination_masked, status, attempt_count, last_error, provider, bookings(id, booking_code)", { count: "exact" });
  if (status) q = q.eq("status", status);
  const from = (page - 1) * 25;
  const { data, error, count } = await q.order("created_at", { ascending: false }).range(from, from + 24);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
