import type { Locale } from "./config";

/**
 * Ambil terjemahan konten CMS: kolom `<field>_en` bila locale en dan terisi,
 * selain itu kolom asli (Bahasa Indonesia).
 */
export function tr<T extends Record<string, unknown>, K extends keyof T & string>(locale: Locale, row: T, field: K): T[K] {
  if (locale === "en") {
    const v = row[`${field}_en` as keyof T];
    if (typeof v === "string" && v.trim()) return v as T[K];
  }
  return row[field];
}

/** Sama seperti `tr` untuk objek setting JSON yang memakai akhiran `En` (mis. titleEn). */
export function trs<T extends Record<string, unknown>, K extends keyof T & string>(locale: Locale, obj: T, field: K): T[K] {
  if (locale === "en") {
    const v = obj[`${field}En` as keyof T];
    if (typeof v === "string" && v.trim()) return v as T[K];
  }
  return obj[field];
}
