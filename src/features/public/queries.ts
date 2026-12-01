import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { readSetting, type SettingKey } from "@/features/cms/settings";
import { toPageContent } from "@/features/cms/content";
import { TAGS } from "./cache-tags";

/*
 * Query konten publik. Semua memakai client anonim (RLS `anon`), jadi hanya data
 * yang memang publik (layanan/dokter aktif, halaman published, setting publik) yang terbaca.
 * Hasil di-cache dan di-invalidasi oleh aksi CMS/admin.
 */

export async function getSettings() {
  "use cache";
  cacheTag(TAGS.settings);
  cacheLife("hours");
  const { data, error } = await createPublicClient().from("site_settings").select("key, value_json");
  if (error) throw new Error(`Gagal memuat pengaturan: ${error.message}`);
  const map = new Map(data.map((r) => [r.key, r.value_json]));
  const get = <K extends SettingKey>(k: K) => readSetting(k, map.get(k));
  return {
    clinic: get("clinic.profile"),
    hero: get("home.hero"),
    highlights: get("home.highlights"),
    seo: get("seo.default"),
  };
}

export async function getActiveServices() {
  "use cache";
  cacheTag(TAGS.services);
  cacheLife("hours");
  const { data, error } = await createPublicClient()
    .from("services")
    .select("id, name, slug, description, duration_minutes, price")
    .eq("is_active", true)
    .order("sort_order")
    .order("name");
  if (error) throw new Error(`Gagal memuat layanan: ${error.message}`);
  return data;
}

export async function getServiceBySlug(slug: string) {
  "use cache";
  cacheTag(TAGS.services, TAGS.doctors);
  cacheLife("hours");
  const { data, error } = await createPublicClient()
    .from("services")
    .select("id, name, slug, description, duration_minutes, price, doctor_services(doctors(id, full_name, specialty, photo_path, is_active))")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat layanan: ${error.message}`);
  if (!data) return null;
  const doctors = data.doctor_services
    .map((ds) => ds.doctors)
    .filter((d): d is NonNullable<typeof d> => Boolean(d?.is_active));
  return { ...data, doctors };
}

export async function getActiveDoctors() {
  "use cache";
  cacheTag(TAGS.doctors);
  cacheLife("hours");
  const { data, error } = await createPublicClient()
    .from("doctors")
    .select("id, full_name, specialty, photo_path")
    .eq("is_active", true)
    .order("full_name");
  if (error) throw new Error(`Gagal memuat dokter: ${error.message}`);
  return data;
}

export async function getDoctorById(id: string) {
  "use cache";
  cacheTag(TAGS.doctors, TAGS.services);
  cacheLife("hours");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await createPublicClient()
    .from("doctors")
    .select(
      "id, full_name, specialty, bio, photo_path, doctor_services(services(id, name, slug, description, duration_minutes, price, is_active)), doctor_schedules(day_of_week, start_time, end_time, is_active)",
    )
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat dokter: ${error.message}`);
  if (!data) return null;
  return {
    ...data,
    services: data.doctor_services
      .map((ds) => ds.services)
      .filter((s): s is NonNullable<typeof s> => Boolean(s?.is_active)),
    schedules: data.doctor_schedules
      .filter((s) => s.is_active)
      .sort((a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time)),
  };
}

export async function getPublishedPage(slug: string) {
  "use cache";
  cacheTag(TAGS.pages, TAGS.page(slug));
  cacheLife("hours");
  const { data, error } = await createPublicClient()
    .from("site_pages")
    .select("slug, title, content_json, meta_title, meta_description, published_at, updated_at")
    .eq("slug", slug)
    .eq("status", "PUBLISHED")
    .maybeSingle();
  if (error) throw new Error(`Gagal memuat halaman: ${error.message}`);
  return data ? { ...data, content: toPageContent(data.content_json) } : null;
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

export async function getPublishedFaqs() {
  "use cache";
  cacheTag(TAGS.faqs);
  cacheLife("hours");
  const { data, error } = await createPublicClient()
    .from("faqs")
    .select("id, question, answer")
    .eq("is_published", true)
    .order("sort_order")
    .order("created_at");
  if (error) throw new Error(`Gagal memuat FAQ: ${error.message}`);
  return data;
}

/** Katalog untuk alur booking: layanan aktif beserta dokter aktif yang menanganinya. */
export async function getBookingCatalog() {
  "use cache";
  cacheTag(TAGS.services, TAGS.doctors);
  cacheLife("hours");
  const { data, error } = await createPublicClient()
    .from("services")
    .select("id, name, slug, description, duration_minutes, price, doctor_services(doctors(id, full_name, specialty, photo_path, is_active))")
    .eq("is_active", true)
    .order("sort_order")
    .order("name");
  if (error) throw new Error(`Gagal memuat katalog booking: ${error.message}`);
  return data
    .map(({ doctor_services, ...s }) => ({
      ...s,
      doctors: doctor_services
        .map((ds) => ds.doctors)
        .filter((d): d is NonNullable<typeof d> => Boolean(d?.is_active))
        .map((d) => ({ id: d.id, full_name: d.full_name, specialty: d.specialty, photo_path: d.photo_path })),
    }))
    .filter((s) => s.doctors.length > 0);
}
