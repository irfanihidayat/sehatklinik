/**
 * Kompres gambar di browser sebelum dikirim (WebP, sisi terpanjang ≤ 2000 px).
 * Mengurangi ukuran unggahan agar tidak melewati batas body server action / Vercel.
 * Server tetap memvalidasi & mengonversi ulang — ini hanya optimasi, bukan kontrol keamanan.
 */
const MAX_SIDE = 2000;
const QUALITY = 0.85;

async function toWebp(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", QUALITY));
    // Browser tanpa encoder WebP mengembalikan PNG/null; pakai file asli bila hasil tidak lebih kecil.
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
  } finally {
    bitmap.close();
  }
}

/** onChange untuk <input type="file">: ganti file terpilih dengan versi WebP terkompresi. */
export async function compressFileInput(e: React.ChangeEvent<HTMLInputElement>): Promise<void> {
  const input = e.currentTarget;
  const file = input.files?.[0];
  if (!file) return;
  try {
    const out = await toWebp(file);
    if (out === file) return;
    const dt = new DataTransfer();
    dt.items.add(out);
    input.files = dt.files;
  } catch {
    // Gagal decode di browser: kirim file asli, server yang memproses.
  }
}
