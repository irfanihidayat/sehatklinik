export const MEDIA_BUCKET = "public-media";
/** Batas file masuk (sebelum konversi). Hasil simpan selalu WebP terkompresi. */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
/** Sisi terpanjang gambar setelah konversi. */
export const MAX_IMAGE_DIMENSION = 2000;

/** URL publik (CDN Supabase) untuk objek di bucket media. */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  return `${base}/storage/v1/object/public/${MEDIA_BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

type ImageExt = "jpg" | "png" | "webp" | "avif";
const SIGNATURES: { ext: ImageExt; mime: string; test: (b: Uint8Array) => boolean }[] = [
  { ext: "jpg", mime: "image/jpeg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    ext: "png",
    mime: "image/png",
    test: (b) => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v),
  },
  {
    ext: "webp",
    mime: "image/webp",
    test: (b) =>
      String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP",
  },
  {
    ext: "avif",
    mime: "image/avif",
    test: (b) => String.fromCharCode(...b.slice(4, 8)) === "ftyp" && ["avif", "avis"].includes(String.fromCharCode(...b.slice(8, 12))),
  },
];

/** Deteksi tipe gambar dari isi file (magic bytes), bukan dari nama/MIME kiriman browser. */
export function detectImageType(bytes: Uint8Array): { ext: ImageExt; mime: string } | null {
  const hit = SIGNATURES.find((s) => s.test(bytes));
  return hit ? { ext: hit.ext, mime: hit.mime } : null;
}
