import { z } from "zod";

/** Path objek di bucket public-media: hanya karakter aman, tanpa traversal. */
export const mediaPathSchema = z
  .string()
  .regex(/^[a-z0-9-]+\/[a-z0-9-]+\.(jpg|png|webp)$/, "Path gambar tidak valid.");

const text = (max: number) => z.string().trim().max(max);

export const clinicProfileSchema = z.object({
  name: text(80).min(1, "Nama klinik wajib diisi."),
  address: text(300),
  phone: text(30),
  whatsapp: text(30),
  email: z.union([z.literal(""), z.email("Format email tidak valid.").max(254)]),
  hours: text(500),
  /** Versi English (opsional); kosong → teks Bahasa Indonesia. */
  addressEn: text(300).default(""),
  hoursEn: text(500).default(""),
});

export const heroSchema = z.object({
  title: text(120).min(1, "Judul wajib diisi."),
  /** Baris kedua judul, ditampilkan dengan warna aksen. Opsional. */
  titleHighlight: text(120).default(""),
  subtitle: text(300),
  imagePath: mediaPathSchema.nullable(),
  /** Gambar khusus layar kecil (potret). Kosong → hero mobile tanpa gambar. */
  mobileImagePath: mediaPathSchema.nullable().default(null),
  imageAlt: text(200),
  /** Versi English (opsional); kosong → teks Bahasa Indonesia. */
  titleEn: text(120).default(""),
  titleHighlightEn: text(120).default(""),
  subtitleEn: text(300).default(""),
  imageAltEn: text(200).default(""),
}).refine((v) => !v.mobileImagePath || v.imageAlt.length > 0, {
  path: ["imageAlt"],
  message: "Teks alternatif wajib diisi bila ada gambar.",
}).refine((v) => !v.imagePath || v.imageAlt.length > 0, {
  path: ["imageAlt"],
  message: "Teks alternatif wajib diisi bila ada gambar.",
});

export const highlightsSchema = z.object({
  items: z.array(z.object({ title: text(80).min(1), text: text(240), titleEn: text(80).default(""), textEn: text(240).default("") })).max(6, "Maksimal 6 keunggulan."),
});

export const seoSchema = z.object({
  title: text(70).min(1, "Judul SEO wajib diisi."),
  description: text(170),
  titleEn: text(70).default(""),
  descriptionEn: text(170).default(""),
});

export const SETTINGS = {
  "clinic.profile": clinicProfileSchema,
  "home.hero": heroSchema,
  "home.highlights": highlightsSchema,
  "seo.default": seoSchema,
} as const;

export type SettingKey = keyof typeof SETTINGS;
export type ClinicProfile = z.infer<typeof clinicProfileSchema>;
export type Hero = z.infer<typeof heroSchema>;
export type Highlights = z.infer<typeof highlightsSchema>;
export type Seo = z.infer<typeof seoSchema>;

export const DEFAULT_SETTINGS: { [K in SettingKey]: z.infer<(typeof SETTINGS)[K]> } = {
  "clinic.profile": { name: "SehatinYuk", address: "", phone: "", whatsapp: "", email: "", hours: "", addressEn: "", hoursEn: "" },
  "home.hero": { title: "Booking janji temu klinik, lebih mudah.", titleHighlight: "", subtitle: "", imagePath: null, mobileImagePath: null, imageAlt: "", titleEn: "", titleHighlightEn: "", subtitleEn: "", imageAltEn: "" },
  "home.highlights": { items: [] },
  "seo.default": { title: "SehatinYuk", description: "Booking janji temu klinik secara online.", titleEn: "", descriptionEn: "" },
};

/** Parse nilai dari DB; jatuh ke default bila data tidak valid (tidak pernah melempar ke halaman publik). */
export function readSetting<K extends SettingKey>(key: K, value: unknown): z.infer<(typeof SETTINGS)[K]> {
  const parsed = SETTINGS[key].safeParse(value);
  return (parsed.success ? parsed.data : DEFAULT_SETTINGS[key]) as z.infer<(typeof SETTINGS)[K]>;
}
