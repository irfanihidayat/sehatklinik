import "server-only";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export type DashboardSummary = {
  today: string;
  today_appointments: number;
  today_waiting_checkin: number;
  bookings_this_month: number;
  pending_payments: number;
  collected_this_month: number;
  recognized_this_month: number;
  payments_need_attention: number;
  failed_notifications_7d: number;
  trend: { date: string; count: number }[];
};

export async function getDashboard() {
  const profile = await requireRole(["ADMIN", "RECEPTIONIST"]);
  const supabase = await createClient();
  const summary = await supabase.rpc("dashboard_summary");
  if (summary.error) throw new Error(summary.error.message);
  const s = summary.data as unknown as DashboardSummary;
  // Rentang hari ini secara eksplisit dalam WIB (tanggal dari database).
  const dayStart = new Date(`${s.today}T00:00:00+07:00`);
  const { data: todayRows, error } = await supabase
    .from("bookings")
    .select("id, booking_code, status, appointment_start, services(name), doctors(full_name), patients(full_name)")
    .gte("appointment_start", dayStart.toISOString())
    .lt("appointment_start", new Date(dayStart.getTime() + 86400e3).toISOString())
    .not("status", "in", "(CANCELLED,EXPIRED)")
    .order("appointment_start");
  if (error) throw new Error(error.message);
  return { role: profile.role, summary: s, todayRows: todayRows ?? [] };
}
