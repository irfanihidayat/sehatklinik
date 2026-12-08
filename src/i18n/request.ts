import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale } from "./config";

/**
 * Locale untuk Server Action / helper auth (root-params tidak tersedia di sana):
 * dibaca dari cookie yang diset proxy pada setiap kunjungan halaman.
 * Sengaja dipisah dari ./server.ts karena modul itu mengimpor next/root-params,
 * yang tidak boleh ikut dibundel ke Server Action.
 */
export async function getRequestLocale(): Promise<Locale> {
  const v = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(v) ? v : DEFAULT_LOCALE;
}
