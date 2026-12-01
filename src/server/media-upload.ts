import "server-only";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { createClient } from "@/lib/supabase/server";
import { detectImageType, MAX_IMAGE_BYTES, MAX_IMAGE_DIMENSION, MEDIA_BUCKET } from "@/features/cms/media";

/**
 * Upload gambar ke bucket media memakai sesi pengguna (storage RLS: hanya ADMIN).
 * Tipe diverifikasi dari isi file (magic bytes), bukan dari nama/MIME kiriman browser.
 */
export async function uploadImage(file: File, folder: "hero" | "doctors"): Promise<{ path: string } | { error: string }> {
  if (file.size > MAX_IMAGE_BYTES) return { error: "Ukuran gambar maksimal 10 MB." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!detectImageType(bytes)) return { error: "Format gambar harus JPG, PNG, WebP, atau AVIF." };

  // Selalu simpan sebagai WebP: diputar sesuai EXIF, metadata dibuang, sisi terpanjang dibatasi.
  let webp: Buffer;
  try {
    webp = await sharp(bytes, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize({ width: MAX_IMAGE_DIMENSION, height: MAX_IMAGE_DIMENSION, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82, effort: 4 })
      .toBuffer();
  } catch {
    return { error: "Gambar tidak dapat diproses. Coba file lain." };
  }

  const path = `${folder}/${randomUUID()}.webp`;
  const supabase = await createClient();
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, webp, {
    contentType: "image/webp",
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
