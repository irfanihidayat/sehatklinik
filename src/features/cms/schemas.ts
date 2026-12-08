import { z } from "zod";
import { MAX_CONTENT_LENGTH } from "./content";

export const RESERVED_SLUGS = ["__placeholder__"];

export const pageSchema = z.object({
  title: z.string().trim().min(1, "Judul wajib diisi.").max(200),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug hanya huruf kecil, angka, dan tanda hubung.")
    .max(80)
    .refine((s) => !RESERVED_SLUGS.includes(s), "Slug tidak boleh dipakai."),
  source: z.string().max(MAX_CONTENT_LENGTH, "Konten terlalu panjang."),
  metaTitle: z.string().trim().max(70, "Maksimal 70 karakter."),
  metaDescription: z.string().trim().max(170, "Maksimal 170 karakter."),
  titleEn: z.string().trim().max(200).default(""),
  sourceEn: z.string().max(MAX_CONTENT_LENGTH, "Konten terlalu panjang.").default(""),
  metaTitleEn: z.string().trim().max(70, "Maksimal 70 karakter.").default(""),
  metaDescriptionEn: z.string().trim().max(170, "Maksimal 170 karakter.").default(""),
});

export const faqSchema = z.object({
  question: z.string().trim().min(3, "Pertanyaan minimal 3 karakter.").max(300),
  answer: z.string().trim().min(1, "Jawaban wajib diisi.").max(4000),
  questionEn: z.string().trim().max(300).default(""),
  answerEn: z.string().trim().max(4000).default(""),
  sortOrder: z.coerce.number().int().min(0).max(9999),
  isPublished: z.boolean(),
});

export const uuidSchema = z.uuid("ID tidak valid.");
