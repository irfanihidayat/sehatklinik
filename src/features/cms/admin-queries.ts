import "server-only";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { readSetting, type SettingKey } from "./settings";
import { toPageContent } from "./content";

/*
 * Query admin (Data Access Layer): setiap fungsi memverifikasi role ADMIN sendiri, karena
 * dengan partial prefetching segmen page dapat dirender terpisah dari layout yang berisi RoleGate.
 * Query memakai sesi pengguna sehingga RLS tetap berlaku. Tidak di-cache.
 */
async function adminClient() {
  await requireRole(["ADMIN"]);
  return createClient();
}

export async function listPages() {
  const supabase = await adminClient();
  const { data, error } = await supabase
    .from("site_pages")
    .select("id, slug, title, status, is_system, published_at, updated_at")
    .order("is_system", { ascending: false })
    .order("title");
  if (error) throw new Error(error.message);
  return data;
}

export async function getPage(id: string) {
  const supabase = await adminClient();
  const { data, error } = await supabase.from("site_pages").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { ...data, content: toPageContent(data.content_json), contentEn: toPageContent(data.content_json_en) } : null;
}

export async function listFaqs() {
  const supabase = await adminClient();
  const { data, error } = await supabase
    .from("faqs")
    .select("id, question, answer, question_en, answer_en, sort_order, is_published")
    .order("sort_order")
    .order("created_at");
  if (error) throw new Error(error.message);
  return data;
}

export async function getSettingsForEdit() {
  const supabase = await adminClient();
  const { data, error } = await supabase.from("site_settings").select("key, value_json");
  if (error) throw new Error(error.message);
  const map = new Map(data.map((r) => [r.key, r.value_json]));
  const get = <K extends SettingKey>(k: K) => readSetting(k, map.get(k));
  return {
    clinic: get("clinic.profile"),
    hero: get("home.hero"),
    highlights: get("home.highlights"),
    seo: get("seo.default"),
  };
}
