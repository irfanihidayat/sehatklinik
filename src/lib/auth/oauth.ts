import { safeNextPath } from "@/lib/auth/roles";
import { localizePath, splitLocale } from "@/i18n/config";

/** Tujuan sah setelah login Google (pasien saja): portal pasien atau alur booking. */
export function oauthNextPath(raw: unknown): string {
  const v = safeNextPath(raw);
  if (!v) return "/patient";
  const { locale, path } = splitLocale(v.split("?")[0]);
  const logical = path + v.slice(v.split("?")[0].length);
  return /^\/(patient(\/|$|\?)|booking(\?|$))/.test(logical) ? localizePath(locale, logical) : localizePath(locale, "/patient");
}

/**
 * Origin untuk URL callback OAuth = origin request yang sedang berjalan.
 * Aman dari pemalsuan Host karena Supabase hanya menerima `redirect_to` yang ada di
 * daftar Redirect URLs project (Authentication → URL Configuration); selain itu ditolak.
 */
export function oauthOrigin(requestUrl: string): string {
  return new URL(requestUrl).origin;
}
