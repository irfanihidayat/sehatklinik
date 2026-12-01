import { safeNextPath } from "@/lib/auth/roles";

/** Tujuan sah setelah login Google (pasien saja): portal pasien atau alur booking. */
export function oauthNextPath(raw: unknown): string {
  const v = safeNextPath(raw);
  return v && /^\/(patient(\/|$|\?)|booking(\?|$))/.test(v) ? v : "/patient";
}

/** Origin aplikasi untuk URL callback OAuth. Di production wajib dari NEXT_PUBLIC_APP_URL (bukan header Host). */
export function oauthOrigin(requestUrl: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") throw new Error("NEXT_PUBLIC_APP_URL wajib diisi di production.");
  return new URL(requestUrl).origin;
}
