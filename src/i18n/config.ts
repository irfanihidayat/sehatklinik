/**
 * Konfigurasi bahasa website publik & portal pasien.
 * Bahasa Indonesia = default tanpa prefix (/layanan); English memakai prefix (/en/layanan).
 * Panel staf (/admin, /doctor), route handler (/auth, /api) tidak dilokalkan.
 */
export const LOCALES = ["id", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "id";
export const LOCALE_COOKIE = "NEXT_LOCALE";

export const isLocale = (v: unknown): v is Locale => v === "id" || v === "en";

/** Path yang tidak pernah diberi prefix bahasa. */
export const UNLOCALIZED_PREFIXES = ["/admin", "/doctor", "/auth", "/api", "/robots.txt", "/sitemap.xml", "/manifest.webmanifest"];

const hasPrefix = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`);

export const isUnlocalized = (path: string) => UNLOCALIZED_PREFIXES.some((p) => hasPrefix(path, p));

/** "/en/layanan" → { locale: "en", path: "/layanan" }; "/id/x" (rewrite internal) dan "/x" → id. */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  for (const l of LOCALES) {
    if (pathname === `/${l}`) return { locale: l, path: "/" };
    if (pathname.startsWith(`/${l}/`)) return { locale: l, path: pathname.slice(l.length + 1) };
  }
  return { locale: DEFAULT_LOCALE, path: pathname };
}

/** Tambahkan prefix bahasa ke path internal ("/layanan" → "/en/layanan" untuk en). */
export function localizePath(locale: Locale, href: string): string {
  if (!href.startsWith("/") || href.startsWith("//") || isUnlocalized(href)) return href;
  const { path } = splitLocale(href.split(/[?#]/)[0]) ;
  const rest = href.slice(href.split(/[?#]/)[0].length);
  if (locale === DEFAULT_LOCALE) return path + rest;
  return (path === "/" ? `/${locale}` : `/${locale}${path}`) + rest;
}

/** Locale untuk Intl (format tanggal, angka). */
export const intlLocale = (locale: Locale) => (locale === "en" ? "en-GB" : "id-ID");
