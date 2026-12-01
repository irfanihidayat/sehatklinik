import "server-only";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { detectImageType, MAX_IMAGE_BYTES, MEDIA_BUCKET } from "@/features/cms/media";

/**
 * Upload gambar ke bucket media memakai sesi pengguna (storage RLS: hanya ADMIN).
 * Tipe diverifikasi dari isi file (magic bytes), bukan dari nama/MIME kiriman browser.
 */
export async function uploadImage(file: File, folder: "hero" | "doctors"): Promise<{ path: string } | { error: string }> {
  if (file.size > MAX_IMAGE_BYTES) return { error: "Ukuran gambar maksimal 2 MB." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectImageType(bytes);
  if (!type) return { error: "Format gambar harus JPG, PNG, atau WebP." };

  const path = `${folder}/${randomUUID()}.${type.ext}`;
  const supabase = await createClient();
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, bytes, {
    contentType: type.mime,
    cacheControl: "31536000",
    upsert: false,
  });
  return error ? { error: "Gagal mengunggah gambar." } : { path };
}

export async function removeImage(path: string | null | undefined): Promise<void> {
  if (!path) return;
  const supabase = await createClient();
  await supabase.storage.from(MEDIA_BUCKET).remove([path]);
}
