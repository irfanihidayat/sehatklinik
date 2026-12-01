"use server";

import { randomUUID } from "node:crypto";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAudit } from "@/server/audit";
import { TAGS } from "@/features/public/cache-tags";
import type { FormState } from "@/features/auth/form-state";
import type { Json } from "@/types/database";
import { detectImageType, MAX_IMAGE_BYTES, MEDIA_BUCKET } from "./media";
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
  const values = { question: str(fd, "question"), answer: str(fd, "answer"), sortOrder: str(fd, "sortOrder") };
  const parsed = faqSchema.safeParse({ ...values, isPublished: fd.get("isPublished") === "on" });
  if (!parsed.success) return invalid(parsed.error, values);
  if (id && !uuidSchema.safeParse(id).success) return failed("FAQ tidak ditemukan.");

  const row = {
    question: parsed.data.question,
    answer: parsed.data.answer,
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
    keys.map((key) => ({ key, value_json: entries[key] as Json, is_public: true, updated_by: actorId })),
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
  };
  const seoValues = { title: str(fd, "seoTitle"), description: str(fd, "seoDescription") };
  const values = { ...clinicValues, seoTitle: seoValues.title, seoDescription: seoValues.description };

  const clinic = clinicProfileSchema.safeParse(clinicValues);
  if (!clinic.success) return invalid(clinic.error, values);
  const seo = seoSchema.safeParse(seoValues);
  if (!seo.success) {
    const fe = z.flattenError(seo.error).fieldErrors;
    return { status: "error", message: "Periksa kembali isian Anda.", values, fieldErrors: { seoTitle: fe.title, seoDescription: fe.description } };
  }
  if (!(await upsertSettings(actor.id, { "clinic.profile": clinic.data, "seo.default": seo.data }))) return failed();
  return { status: "success", message: "Informasi klinik disimpan." };
}

/** Upload gambar ke bucket media. Tipe diverifikasi dari isi file (magic bytes), bukan dari klaim browser. */
async function uploadImage(file: File, folder: "hero" | "doctors"): Promise<{ path: string } | { error: string }> {
  if (file.size > MAX_IMAGE_BYTES) return { error: "Ukuran gambar maksimal 2 MB." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectImageType(bytes);
  if (!type) return { error: "Format gambar harus JPG, PNG, atau WebP." };

  const path = `${folder}/${randomUUID()}.${type.ext}`;
  const supabase = await createClient(); // storage RLS: hanya ADMIN yang boleh upload
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, bytes, {
    contentType: type.mime,
    cacheControl: "31536000",
    upsert: false,
  });
  return error ? { error: "Gagal mengunggah gambar." } : { path };
}

export async function saveHomeSettings(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const supabase = await createClient();
  const { data: current } = await supabase.from("site_settings").select("value_json").eq("key", "home.hero").maybeSingle();
  const currentPath = heroSchema.safeParse(current?.value_json).data?.imagePath ?? null;

  const values: Record<string, string> = { title: str(fd, "title"), subtitle: str(fd, "subtitle"), imageAlt: str(fd, "imageAlt") };
  for (let i = 0; i < 6; i++) {
    values[`hl${i}Title`] = str(fd, `hl${i}Title`);
    values[`hl${i}Text`] = str(fd, `hl${i}Text`);
  }
  let imagePath = fd.get("removeImage") === "on" ? null : currentPath;

  const file = fd.get("image");
  let uploaded: string | null = null;
  if (file instanceof File && file.size > 0) {
    const result = await uploadImage(file, "hero");
    if ("error" in result) return { status: "error", fieldErrors: { image: [result.error] }, values };
    uploaded = imagePath = result.path;
  }

  const hero = heroSchema.safeParse({ ...values, imagePath });
  const items = Array.from({ length: 6 }, (_, i) => ({ title: str(fd, `hl${i}Title`).trim(), text: str(fd, `hl${i}Text`).trim() }))
    .filter((h) => h.title || h.text);
  const highlights = highlightsSchema.safeParse({ items });

  const cleanupUpload = async () => {
    if (uploaded) await supabase.storage.from(MEDIA_BUCKET).remove([uploaded]);
  };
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
  if (currentPath && currentPath !== hero.data.imagePath) {
    await supabase.storage.from(MEDIA_BUCKET).remove([currentPath]);
  }
  return { status: "success", message: "Beranda disimpan." };
}
