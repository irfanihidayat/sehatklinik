"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAudit } from "@/server/audit";
import { TAGS } from "@/features/public/cache-tags";
import type { FormState } from "@/features/auth/form-state";
import type { Json } from "@/types/database";
import { uploadImage } from "@/server/media-upload";
import { MEDIA_BUCKET } from "./media";
import { faqSchema, pageSchema, uuidSchema } from "./schemas";
import { clinicProfileSchema, heroSchema, highlightsSchema, seoSchema, type SettingKey } from "./settings";

/*
 * Semua aksi CMS:
 *   1. memverifikasi role ADMIN di server,
 *   2. memvalidasi input dengan Zod,
 *   3. menulis memakai sesi admin (RLS tetap berlaku),
 *   4. mencatat audit log,
 *   5. meng-invalidasi cache konten publik.
 */

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");

function invalid(error: z.ZodError, values?: Record<string, string>): FormState {
  return {
    status: "error",
    message: "Periksa kembali isian Anda.",
    fieldErrors: z.flattenError(error).fieldErrors as FormState["fieldErrors"],
    values,
  };
}

const failed = (message = "Gagal menyimpan. Coba lagi."): FormState => ({ status: "error", message });

// ---------------------------------------------------------------------------
// Halaman
// ---------------------------------------------------------------------------
export async function savePage(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = str(fd, "id");
  const values = {
    title: str(fd, "title"),
    slug: str(fd, "slug"),
    source: str(fd, "source"),
    metaTitle: str(fd, "metaTitle"),
    metaDescription: str(fd, "metaDescription"),
    titleEn: str(fd, "titleEn"),
    sourceEn: str(fd, "sourceEn"),
    metaTitleEn: str(fd, "metaTitleEn"),
    metaDescriptionEn: str(fd, "metaDescriptionEn"),
  };
  const supabase = await createClient();

  let before: { slug: string; is_system: boolean; title: string } | null = null;
  if (id) {
    if (!uuidSchema.safeParse(id).success) return failed("Halaman tidak ditemukan.");
    const { data } = await supabase.from("site_pages").select("slug, is_system, title").eq("id", id).maybeSingle();
    if (!data) return failed("Halaman tidak ditemukan.");
    before = data;
    if (data.is_system) values.slug = data.slug; // slug halaman sistem terkunci
  }

  const parsed = pageSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  const v = parsed.data;
  const row = {
    title: v.title,
    slug: v.slug,
    content_json: { version: 1, source: v.source } satisfies Json,
    meta_title: v.metaTitle || null,
    meta_description: v.metaDescription || null,
    title_en: v.titleEn || null,
    content_json_en: v.sourceEn.trim() ? ({ version: 1, source: v.sourceEn } satisfies Json) : null,
    meta_title_en: v.metaTitleEn || null,
    meta_description_en: v.metaDescriptionEn || null,
  };

  const result = id
    ? await supabase.from("site_pages").update(row).eq("id", id).select("id").single()
    : await supabase.from("site_pages").insert(row).select("id").single();
  if (result.error) {
    if (result.error.code === "23505") {
      return { status: "error", fieldErrors: { slug: ["Slug sudah dipakai halaman lain."] }, values };
    }
    return failed();
  }

  await writeAudit({
    actorId: actor.id,
    action: id ? "cms.page.update" : "cms.page.create",
    entityType: "site_pages",
    entityId: result.data.id,
    before,
    after: { title: v.title, slug: v.slug },
  });
  updateTag(TAGS.pages);
  updateTag(TAGS.page(v.slug));
  if (before && before.slug !== v.slug) updateTag(TAGS.page(before.slug));

  if (!id) redirect(`/admin/cms/pages/${result.data.id}`);
  return { status: "success", message: "Perubahan disimpan." };
}

export async function setPageStatus(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = uuidSchema.safeParse(str(fd, "id"));
  const status = z.enum(["DRAFT", "PUBLISHED"]).safeParse(str(fd, "status"));
  if (!id.success || !status.success) return failed("Permintaan tidak valid.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("site_pages")
    .update({ status: status.data })
    .eq("id", id.data)
    .select("slug, content_json")
    .single();
  if (error) return failed();

  await writeAudit({
    actorId: actor.id,
    action: status.data === "PUBLISHED" ? "cms.page.publish" : "cms.page.unpublish",
    entityType: "site_pages",
    entityId: id.data,
    after: { status: status.data },
  });
  updateTag(TAGS.pages);
  updateTag(TAGS.page(data.slug));
  return {
    status: "success",
    message: status.data === "PUBLISHED" ? "Halaman dipublikasikan." : "Halaman dikembalikan ke draf.",
  };
}

export async function deletePage(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = uuidSchema.safeParse(str(fd, "id"));
  if (!id.success) return failed("Permintaan tidak valid.");

  const supabase = await createClient();
  const { data: page } = await supabase.from("site_pages").select("slug, title, is_system").eq("id", id.data).maybeSingle();
  if (!page) return failed("Halaman tidak ditemukan.");
  if (page.is_system) return failed("Halaman sistem tidak dapat dihapus.");

  const { error } = await supabase.from("site_pages").delete().eq("id", id.data);
  if (error) return failed("Gagal menghapus halaman.");

  await writeAudit({ actorId: actor.id, action: "cms.page.delete", entityType: "site_pages", entityId: id.data, before: page });
  updateTag(TAGS.pages);
  updateTag(TAGS.page(page.slug));
  redirect("/admin/cms/pages");
}

// ---------------------------------------------------------------------------
// FAQ
// ---------------------------------------------------------------------------
export async function saveFaq(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = str(fd, "id");
  const values = { question: str(fd, "question"), answer: str(fd, "answer"), questionEn: str(fd, "questionEn"), answerEn: str(fd, "answerEn"), sortOrder: str(fd, "sortOrder") };
  const parsed = faqSchema.safeParse({ ...values, isPublished: fd.get("isPublished") === "on" });
  if (!parsed.success) return invalid(parsed.error, values);
  if (id && !uuidSchema.safeParse(id).success) return failed("FAQ tidak ditemukan.");

  const row = {
    question: parsed.data.question,
    answer: parsed.data.answer,
    question_en: parsed.data.questionEn || null,
    answer_en: parsed.data.answerEn || null,
    sort_order: parsed.data.sortOrder,
    is_published: parsed.data.isPublished,
  };
  const supabase = await createClient();
  const result = id
    ? await supabase.from("faqs").update(row).eq("id", id).select("id").single()
    : await supabase.from("faqs").insert(row).select("id").single();
  if (result.error) return failed();

  await writeAudit({
    actorId: actor.id,
    action: id ? "cms.faq.update" : "cms.faq.create",
    entityType: "faqs",
    entityId: result.data.id,
    after: row,
  });
  updateTag(TAGS.faqs);
  return { status: "success", message: id ? "FAQ diperbarui." : "FAQ ditambahkan." };
}

export async function deleteFaq(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = uuidSchema.safeParse(str(fd, "id"));
  if (!id.success) return failed("Permintaan tidak valid.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("faqs").delete().eq("id", id.data).select("question").maybeSingle();
  if (error || !data) return failed("Gagal menghapus FAQ.");
  await writeAudit({ actorId: actor.id, action: "cms.faq.delete", entityType: "faqs", entityId: id.data, before: data });
  updateTag(TAGS.faqs);
  return { status: "success", message: "FAQ dihapus." };
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
async function upsertSettings(actorId: string, entries: Partial<Record<SettingKey, unknown>>): Promise<boolean> {
  const supabase = await createClient();
  const keys = Object.keys(entries) as SettingKey[];
  const { data: before } = await supabase.from("site_settings").select("key, value_json").in("key", keys);
  const { error } = await supabase.from("site_settings").upsert(
    keys.map((key) => ({ key, value_json: entries[key] as NonNullable<Json>, is_public: true, updated_by: actorId })),
  );
  if (error) return false;
  await writeAudit({ actorId, action: "cms.settings.update", entityType: "site_settings", entityId: keys.join(","), before, after: entries });
  updateTag(TAGS.settings);
  return true;
}

export async function saveClinicSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const clinicValues = {
    name: str(fd, "name"),
    address: str(fd, "address"),
    phone: str(fd, "phone"),
    whatsapp: str(fd, "whatsapp"),
    email: str(fd, "email"),
    hours: str(fd, "hours"),
    addressEn: str(fd, "addressEn"),
    hoursEn: str(fd, "hoursEn"),
  };
  const seoValues = { title: str(fd, "seoTitle"), description: str(fd, "seoDescription"), titleEn: str(fd, "seoTitleEn"), descriptionEn: str(fd, "seoDescriptionEn") };
  const values = { ...clinicValues, seoTitle: seoValues.title, seoDescription: seoValues.description, seoTitleEn: seoValues.titleEn, seoDescriptionEn: seoValues.descriptionEn };

  const clinic = clinicProfileSchema.safeParse(clinicValues);
  if (!clinic.success) return invalid(clinic.error, values);
  const seo = seoSchema.safeParse(seoValues);
  if (!seo.success) {
    const fe = z.flattenError(seo.error).fieldErrors;
    return { status: "error", message: "Periksa kembali isian Anda.", values, fieldErrors: { seoTitle: fe.title, seoDescription: fe.description, seoTitleEn: fe.titleEn, seoDescriptionEn: fe.descriptionEn } };
  }
  if (!(await upsertSettings(actor.id, { "clinic.profile": clinic.data, "seo.default": seo.data }))) return failed();
  return { status: "success", message: "Informasi klinik disimpan." };
}

export async function saveHomeSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const supabase = await createClient();
  const { data: current } = await supabase.from("site_settings").select("value_json").eq("key", "home.hero").maybeSingle();
  const currentHero = heroSchema.safeParse(current?.value_json).data;
  const currentPath = currentHero?.imagePath ?? null;
  const currentMobilePath = currentHero?.mobileImagePath ?? null;

  const values: Record<string, string> = {
    title: str(fd, "title"), titleHighlight: str(fd, "titleHighlight"), subtitle: str(fd, "subtitle"), imageAlt: str(fd, "imageAlt"),
    titleEn: str(fd, "titleEn"), titleHighlightEn: str(fd, "titleHighlightEn"), subtitleEn: str(fd, "subtitleEn"), imageAltEn: str(fd, "imageAltEn"),
  };
  for (let i = 0; i < 6; i++) {
    values[`hl${i}Title`] = str(fd, `hl${i}Title`);
    values[`hl${i}Text`] = str(fd, `hl${i}Text`);
    values[`hl${i}TitleEn`] = str(fd, `hl${i}TitleEn`);
    values[`hl${i}TextEn`] = str(fd, `hl${i}TextEn`);
  }
  let imagePath = fd.get("removeImage") === "on" ? null : currentPath;
  let mobileImagePath = fd.get("removeMobileImage") === "on" ? null : currentMobilePath;

  const uploads: string[] = [];
  const cleanupUpload = async () => {
    if (uploads.length) await supabase.storage.from(MEDIA_BUCKET).remove(uploads);
  };
  for (const field of ["image", "mobileImage"] as const) {
    const file = fd.get(field);
    if (!(file instanceof File) || file.size === 0) continue;
    const result = await uploadImage(file, "hero");
    if ("error" in result) {
      await cleanupUpload();
      return { status: "error", fieldErrors: { [field]: [result.error] }, values };
    }
    uploads.push(result.path);
    if (field === "image") imagePath = result.path;
    else mobileImagePath = result.path;
  }

  const hero = heroSchema.safeParse({ ...values, imagePath, mobileImagePath });
  const items = Array.from({ length: 6 }, (_, i) => ({
    title: str(fd, `hl${i}Title`).trim(), text: str(fd, `hl${i}Text`).trim(),
    titleEn: str(fd, `hl${i}TitleEn`).trim(), textEn: str(fd, `hl${i}TextEn`).trim(),
  }))
    .filter((h) => h.title || h.text);
  const highlights = highlightsSchema.safeParse({ items });

  if (!hero.success) {
    await cleanupUpload();
    return invalid(hero.error, values);
  }
  if (!highlights.success) {
    await cleanupUpload();
    return { status: "error", message: "Setiap keunggulan wajib memiliki judul (maks. 80 karakter).", values };
  }

  if (!(await upsertSettings(actor.id, { "home.hero": hero.data, "home.highlights": highlights.data }))) {
    await cleanupUpload();
    return failed();
  }
  // Hapus gambar lama setelah setting baru tersimpan.
  const stale = [
    currentPath !== hero.data.imagePath ? currentPath : null,
    currentMobilePath !== hero.data.mobileImagePath ? currentMobilePath : null,
  ].filter((p): p is string => Boolean(p));
  if (stale.length) await supabase.storage.from(MEDIA_BUCKET).remove(stale);
  return { status: "success", message: "Beranda disimpan." };
}
