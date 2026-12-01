import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";
import { processOutbox, type OutboxSummary } from "./notifications";
import { syncPaymentFromGateway } from "./payments";

export type JobResult = { status: "SUCCEEDED" | "FAILED" | "SKIPPED"; summary?: Record<string, unknown>; error?: string };

/**
 * Jalankan job dengan pencatatan job_runs. Hanya satu run per job pada satu waktu (dijaga database);
 * pemanggilan yang tumpang tindih dilewati. Error dicatat dan tidak dilempar ulang.
 */
export async function runJob(job: string, fn: () => Promise<Record<string, unknown>>): Promise<JobResult> {
  const db = createAdminClient();
  const { data: runId, error } = await db.rpc("start_job_run", { p_job: job });
  if (error) throw new Error(`start_job_run gagal: ${error.code}`);
  if (!runId) return { status: "SKIPPED", error: "Run lain masih berjalan" };

  try {
    const summary = await fn();
    await db.rpc("finish_job_run", { p_id: runId, p_ok: true, p_summary: summary as Json, p_error: "" });
    console.info(`[job:${job}] selesai`, summary);
    return { status: "SUCCEEDED", summary };
  } catch (e) {
    const message = (e as Error).message.slice(0, 500);
    await db.rpc("finish_job_run", { p_id: runId, p_ok: false, p_summary: null, p_error: message });
    console.error(`[job:${job}] gagal`, message);
    return { status: "FAILED", error: message };
  }
}

/**
 * Kedaluwarsa booking yang belum dibayar.
 * 1. Rekonsiliasi: periksa ke Midtrans pembayaran online yang masih menunggu (webhook bisa terlewat),
 *    agar booking yang sebenarnya sudah dibayar tidak ikut kedaluwarsa.
 * 2. Tandai EXPIRED booking PENDING_PAYMENT yang lewat batas (idempotent, melepas slot).
 */
export async function bookingExpirationJob(): Promise<Record<string, unknown>> {
  const db = createAdminClient();
  const { data: pending, error } = await db
    .from("payments")
    .select("gateway_order_id, bookings!inner(status, expires_at)")
    .eq("gateway", "midtrans")
    .in("status", ["UNPAID", "PENDING"])
    .not("snap_token", "is", null) // transaksi gateway pernah dibuat
    .eq("bookings.status", "PENDING_PAYMENT")
    .order("created_at")
    .limit(25);
  if (error) throw new Error(`query pembayaran gagal: ${error.message}`);

  const reconcile: Record<string, number> = {};
  for (const p of pending) {
    try {
      const r = await syncPaymentFromGateway(p.gateway_order_id, "status_sync");
      reconcile[r] = (reconcile[r] ?? 0) + 1;
    } catch {
      reconcile.ERROR = (reconcile.ERROR ?? 0) + 1; // gateway sementara tidak tersedia; dicoba run berikutnya
    }
  }

  const { data: expired, error: expireError } = await db.rpc("expire_overdue_bookings");
  if (expireError) throw new Error(`expire_overdue_bookings gagal: ${expireError.code}`);
  const { data: pruned } = await db.rpc("prune_job_runs");
  const { data: prunedLimits } = await db.rpc("prune_rate_limits");
  return { checkedPayments: pending.length, reconcile, expiredBookings: expired ?? 0, prunedJobRuns: pruned ?? 0, prunedRateLimits: prunedLimits ?? 0 };
}

/** Kirim notifikasi yang jatuh tempo (termasuk pengingat H-1 & hari H). Beberapa batch, dibatasi. */
export async function remindersJob(): Promise<Record<string, unknown>> {
  const total: OutboxSummary = { claimed: 0, sent: 0, simulated: 0, skipped: 0, retry: 0, failed: 0 };
  for (let i = 0; i < 5; i++) {
    const s = await processOutbox(20);
    for (const k of Object.keys(total) as (keyof OutboxSummary)[]) total[k] += s[k];
    if (s.claimed < 20) break;
  }
  return total;
}
