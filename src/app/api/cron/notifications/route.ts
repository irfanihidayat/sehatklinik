import { checkCronAuth } from "@/server/cron-auth";
import { processOutbox } from "@/server/notifications";

/**
 * Proses outbox notifikasi (termasuk pengingat yang sudah jatuh tempo).
 * Dilindungi CRON_SECRET; aman dijalankan berulang. Vercel Cron memanggil dengan GET.
 */
async function run(request: Request) {
  const denied = checkCronAuth(request);
  if (denied) return denied;
  try {
    let total = { claimed: 0, sent: 0, simulated: 0, skipped: 0, retry: 0, failed: 0 };
    // Beberapa batch per pemanggilan, dibatasi agar tidak melewati batas waktu fungsi.
    for (let i = 0; i < 5; i++) {
      const s = await processOutbox(20);
      total = Object.fromEntries(Object.entries(total).map(([k, v]) => [k, v + s[k as keyof typeof s]])) as typeof total;
      if (s.claimed < 20) break;
    }
    return Response.json(total);
  } catch (e) {
    console.error("[cron:notifications] gagal", (e as Error).message);
    return Response.json({ error: "failed" }, { status: 500 });
  }
}

export const GET = run;
export const POST = run;
