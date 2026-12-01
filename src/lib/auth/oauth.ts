import { safeNextPath } from "@/lib/auth/roles";

/** Tujuan sah setelah login Google (pasien saja): portal pasien atau alur booking. */
export function oauthNextPath(raw: unknown): string {
  const v = safeNextPath(raw);
  return v && /^\/(patient(\/|$|\?)|booking(\?|$))/.test(v) ? v : "/patient";
}

/**
 * Origin untuk URL callback OAuth = origin request yang sedang berjalan.
 * Aman dari pemalsuan Host karena Supabase hanya menerima `redirect_to` yang ada di
 * daftar Redirect URLs project (Authentication → URL Configuration); selain itu ditolak.
 */
export function oauthOrigin(requestUrl: string): string {
  return new URL(requestUrl).origin;
}
