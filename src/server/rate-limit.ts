import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Batas per kunci (docs/TRD.md §10). Jendela tetap; disimpan di database agar berlaku lintas instance.
 * Gagal menghubungi database = diizinkan (fail-open) + dicatat, agar gangguan limiter tidak mematikan aplikasi.
 */
export const LIMITS = {
  // Per IP longgar (staf klinik sering berbagi satu IP/NAT); per email ketat untuk mencegah brute force satu akun.
  loginIp: { limit: 60, windowSeconds: 600 },
  loginEmail: { limit: 8, windowSeconds: 600 },
  signupIp: { limit: 5, windowSeconds: 3600 },
  resetEmail: { limit: 3, windowSeconds: 3600 },
  resetIp: { limit: 10, windowSeconds: 3600 },
  bookingUser: { limit: 10, windowSeconds: 3600 },
  availabilityIp: { limit: 120, windowSeconds: 60 },
  paymentUser: { limit: 20, windowSeconds: 3600 },
} as const;
export type LimitName = keyof typeof LIMITS;

/** IP klien dari header proxy (Vercel menetapkan x-forwarded-for). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}

export async function rateLimit(name: LimitName, identifier: string): Promise<boolean> {
  const { limit, windowSeconds } = LIMITS[name];
  const keyHash = createHash("sha256").update(`${name}:${identifier.toLowerCase()}`).digest("hex");
  try {
    const { data, error } = await createAdminClient().rpc("rate_limit_hit", { p_key_hash: keyHash, p_limit: limit, p_window_seconds: windowSeconds });
    if (error) throw new Error(error.code);
    return data !== false;
  } catch (e) {
    console.error("[rate-limit] gagal, diizinkan (fail-open)", { name, error: (e as Error).message });
    return true;
  }
}

export const TOO_MANY = "Terlalu banyak percobaan. Silakan coba lagi beberapa saat lagi.";
