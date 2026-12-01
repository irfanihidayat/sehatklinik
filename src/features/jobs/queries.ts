import "server-only";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const JOBS = [
  { key: "booking_expiration", label: "Kedaluwarsa booking & rekonsiliasi pembayaran", path: "/api/cron/booking-expiration" },
  { key: "appointment_reminders", label: "Pengingat & pengiriman notifikasi", path: "/api/cron/appointment-reminders" },
] as const;

/** Batas "terlambat": bila tidak ada run sukses dalam rentang ini, jadwal cron kemungkinan tidak aktif. */
export const STALE_MINUTES = 30;

export async function getJobHealth() {
  await requireRole(["ADMIN"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("job_runs")
    .select("job, status, started_at, finished_at, summary, error")
    .order("started_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  const now = Date.now();
  return JOBS.map((j) => {
    const runs = data.filter((r) => r.job === j.key);
    const lastSuccess = runs.find((r) => r.status === "SUCCEEDED");
    const last = runs.find((r) => r.status !== "SKIPPED");
    const stale = !lastSuccess || now - new Date(lastSuccess.started_at).getTime() > STALE_MINUTES * 60e3;
    return { ...j, last, lastSuccess, stale, failing: last?.status === "FAILED", recent: runs.slice(0, 5) };
  });
}
