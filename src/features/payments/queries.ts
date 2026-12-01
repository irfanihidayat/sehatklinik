import "server-only";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

export type PaymentStatus = Database["public"]["Enums"]["payment_status"];
export const PAYMENT_PAGE_SIZE = 25;

export async function listPayments(f: { status?: PaymentStatus; attention: boolean; q?: string; from?: string; to?: string; page: number }) {
  await requireRole(["ADMIN", "RECEPTIONIST"]);
  const supabase = await createClient();
  let q = supabase
    .from("payments")
    .select("id, created_at, paid_at, amount, refunded_amount, payment_type, status, gateway, gateway_order_id, needs_attention, bookings!inner(id, booking_code, patients(full_name))", { count: "exact" });
  if (f.status) q = q.eq("status", f.status);
  if (f.attention) q = q.eq("needs_attention", true);
  if (f.from) q = q.gte("created_at", `${f.from}T00:00:00+07:00`);
  if (f.to) q = q.lt("created_at", new Date(new Date(`${f.to}T00:00:00+07:00`).getTime() + 86400e3).toISOString());
  if (f.q) {
    const term = f.q.replace(/[%,()*\\:]/g, " ").trim();
    if (term) q = q.ilike("gateway_order_id", `%${term}%`); // order ID diawali kode booking
  }
  const from = (f.page - 1) * PAYMENT_PAGE_SIZE;
  const { data, error, count } = await q.order("created_at", { ascending: false }).range(from, from + PAYMENT_PAGE_SIZE - 1);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}
