import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { readSetting, type SettingKey } from "@/features/cms/settings";
import { toPageContent } from "@/features/cms/content";
import { TAGS } from "./cache-tags";
import { getLocale } from "@/i18n/server";
import { tr, trs } from "@/i18n/content";
import type { Locale } from "@/i18n/config";

/* Terjemahan baris konten: kolom *_en dipakai bila locale en dan terisi. */
const trService = <T extends { name: string; description: string | null; name_en?: string | null; description_en?: string | null }>(l: Locale, s: T) =>
  ({ ...s, name: tr(l, s, "name"), description: tr(l, s, "description") });
const trDoctor = <T extends { specialty: string; specialty_en?: string | null }>(l: Locale, d: T) => ({ ...d, specialty: tr(l, d, "specialty") });

/*
 * Query konten publik. Semua memakai client anonim (RLS `anon`), jadi hanya data
 * yang memang publik (layanan/dokter aktif, halaman published, setting publik) yang terbaca.
 * Hasil di-cache dan di-invalidasi oleh aksi CMS/admin. Teks mengikuti bahasa halaman (kolom *_en).
 */

async function getSettingsCached(l: Locale) {
  "use cache";
  cacheTag(TAGS.settings);
  cacheLife("hours");
  const { data, error } = await createPublicClient().from("site_settings").select("key, value_json");
  if (error) throw new Error(`Gagal memuat pengaturan: ${error.message}`);
  const map = new Map(data.map((r) => [r.key, r.value_json]));
  const get = <K extends SettingKey>(k: K) => readSetting(k, map.get(k));
  const clinic = get("clinic.profile");
  const hero = get("home.hero");
  const highlights = get("home.highlights");
  const seo = get("seo.default");
  return {
    clinic: { ...clinic, address: trs(l, clinic, "address"), hours: trs(l, clinic, "hours") },
    hero: {
      ...hero,
      title: trs(l, hero, "title"),
      // Baris kedua ikut versi English bila judul English diisi (keduanya satu kalimat).
      titleHighlight: l === "en" && hero.titleEn.trim() ? hero.titleHighlightEn : hero.titleHighlight,
      subtitle: trs(l, hero, "subtitle"),
      imageAlt: trs(l, hero, "imageAlt"),
    },
    highlights: { items: highlights.items.map((i) => ({ ...i, title: trs(l, i, "title"), text: trs(l, i, "text") })) },
    seo: { ...seo, title: trs(l, seo, "title"), description: trs(l, seo, "description") },
  };
}

export async function getSettings() {
  return getSettingsCached(await getLocale());
}

async function getActiveServicesCached(l: Locale) {
  "use cache";
  cacheTag(TAGS.services);
  cacheLife("hours");
  const { data, error } = await createPublicClient()
    .from("services")
    .select("id, name, slug, description, name_en, description_en, duration_minutes, price")
    .eq("is_active", true)
    .order("sort_order")
    .order("name");
  if (error) throw new Error(`Gagal memuat layanan: ${error.message}`);
  return data.map((s) => trService(l, s));
}

export async function getActiveServices() {
  return getActiveServicesCached(await getLocale());
}

async function getServiceBySlugCached(slug: string, l: Locale) {
  "use cache";
  cacheTag(TAGS.services, TAGS.doctors);
  cacheLife("hours");
  const { data, error } = await createPublicClient()
    .from("services")
    .select("id, name, slug, description, name_en, description_en, duration_minutes, price, doctor_services(doctors(id, full_name, specialty, specialty_en, photo_path, is_active))")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat layanan: ${error.message}`);
  if (!data) return null;
  const doctors = data.doctor_services
    .map((ds) => ds.doctors)
    .filter((d): d is NonNullable<typeof d> => Boolean(d?.is_active))
    .map((d) => trDoctor(l, d));
  return { ...trService(l, data), doctors };
}

export async function getServiceBySlug(slug: string) {
  return getServiceBySlugCached(slug, await getLocale());
}

async function getActiveDoctorsCached(l: Locale) {
  "use cache";
  cacheTag(TAGS.doctors);
  cacheLife("hours");
  const { data, error } = await createPublicClient()
    .from("doctors")
    .select("id, full_name, specialty, specialty_en, photo_path")
    .eq("is_active", true)
    .order("full_name");
  if (error) throw new Error(`Gagal memuat dokter: ${error.message}`);
  return data.map((d) => trDoctor(l, d));
}

export async function getActiveDoctors() {
  return getActiveDoctorsCached(await getLocale());
}

async function getDoctorByIdCached(id: string, l: Locale) {
  "use cache";
  cacheTag(TAGS.doctors, TAGS.services);
  cacheLife("hours");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await createPublicClient()
    .from("doctors")
    .select(
      "id, full_name, specialty, specialty_en, bio, bio_en, photo_path, doctor_services(services(id, name, slug, description, name_en, description_en, duration_minutes, price, is_active)), doctor_schedules(day_of_week, start_time, end_time, is_active)",
    )
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat dokter: ${error.message}`);
  if (!data) return null;
  return {
    ...trDoctor(l, data),
    bio: tr(l, data, "bio"),
    services: data.doctor_services
      .map((ds) => ds.services)
      .filter((s): s is NonNullable<typeof s> => Boolean(s?.is_active))
      .map((s) => trService(l, s)),
    schedules: data.doctor_schedules
      .filter((s) => s.is_active)
      .sort((a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time)),
  };
}

export async function getDoctorById(id: string) {
  return getDoctorByIdCached(id, await getLocale());
}

async function getPublishedPageCached(slug: string, l: Locale) {
  "use cache";
  cacheTag(TAGS.pages, TAGS.page(slug));
  cacheLife("hours");
  const { data, error } = await createPublicClient()
    .from("site_pages")
    .select("slug, title, content_json, meta_title, meta_description, title_en, content_json_en, meta_title_en, meta_description_en, published_at, updated_at")
    .eq("slug", slug)
    .eq("status", "PUBLISHED")
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat halaman: ${error.message}`);
  if (!data) return null;
  const contentEn = toPageContent(data.content_json_en);
  const useEn = l === "en" && contentEn.source.trim() !== "";
  return {
    ...data,
    title: tr(l, data, "title"),
    meta_title: tr(l, data, "meta_title"),
    meta_description: tr(l, data, "meta_description"),
    content: useEn ? contentEn : toPageContent(data.content_json),
  };
}

export async function getPublishedPage(slug: string) {
  return getPublishedPageCached(slug, await getLocale());
}

export async function getPublishedPageSlugs() {
  "use cache";
  cacheTag(TAGS.pages);
  cacheLife("hours");
  const { data } = await createPublicClient()
    .from("site_pages")
    .select("slug")
    .eq("status", "PUBLISHED")
    .eq("is_system", false);
  return (data ?? []).map((p) => p.slug);
}

async function getPublishedFaqsCached(l: Locale) {
  "use cache";
  cacheTag(TAGS.faqs);
  cacheLife("hours");
  const { data, error } = await createPublicClient()
    .from("faqs")
    .select("id, question, answer, question_en, answer_en")
    .eq("is_published", true)
    .order("sort_order")
    .order("created_at");
  if (error) throw new Error(`Gagal memuat FAQ: ${error.message}`);
  return data.map((f) => ({ id: f.id, question: tr(l, f, "question"), answer: tr(l, f, "answer") }));
}

export async function getPublishedFaqs() {
  return getPublishedFaqsCached(await getLocale());
}

/** Katalog untuk alur booking: layanan aktif beserta dokter aktif yang menanganinya. */
async function getBookingCatalogCached(l: Locale) {
  "use cache";
  cacheTag(TAGS.services, TAGS.doctors);
  cacheLife("hours");
  const { data, error } = await createPublicClient()
    .from("services")
    .select("id, name, slug, description, name_en, description_en, duration_minutes, price, doctor_services(doctors(id, full_name, specialty, specialty_en, photo_path, is_active))")
    .eq("is_active", true)
    .order("sort_order")
    .order("name");
  if (error) throw new Error(`Gagal memuat katalog booking: ${error.message}`);
  return data
    .map(({ doctor_services, ...s }) => ({
      ...trService(l, s),
      doctors: doctor_services
        .map((ds) => ds.doctors)
        .filter((d): d is NonNullable<typeof d> => Boolean(d?.is_active))
        .map((d) => ({ id: d.id, full_name: d.full_name, specialty: tr(l, d, "specialty"), photo_path: d.photo_path })),
    }))
    .filter((s) => s.doctors.length > 0);
}

export async function getBookingCatalog() {
  return getBookingCatalogCached(await getLocale());
}
