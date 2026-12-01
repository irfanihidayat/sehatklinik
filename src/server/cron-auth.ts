import "server-only";
import { timingSafeEqual } from "node:crypto";

/** Verifikasi `Authorization: Bearer <CRON_SECRET>` secara constant-time. null = boleh lanjut. */
export function checkCronAuth(request: Request): Response | null {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) {
    return Response.json({ error: "CRON_SECRET belum dikonfigurasi (min. 16 karakter)" }, { status: 503 });
  }
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return null;
}
