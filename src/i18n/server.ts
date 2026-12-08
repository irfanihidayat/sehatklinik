import "server-only";
import { lang } from "next/root-params";
import { DEFAULT_LOCALE, isLocale, type Locale } from "./config";
import { getDictionary } from "./dictionaries";

/**
 * Locale halaman saat ini dari segmen root `[lang]` (next/root-params). Dapat dipakai di
 * Server Component mana pun di bawah app/[lang], termasuk di fungsi `'use cache'`
 * (locale otomatis menjadi bagian cache key). Di luar [lang] (panel staf) → "id".
 */
export async function getLocale(): Promise<Locale> {
  try {
    const v = await lang();
    return isLocale(v) ? v : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

export async function getI18n() {
  const locale = await getLocale();
  return { locale, t: getDictionary(locale) };
}
