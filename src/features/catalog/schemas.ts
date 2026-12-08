import { z } from "zod";
import { DATE_RE, isRealDate, TIME_RE, toMinutes } from "../schedules/logic.ts";

const optionalText = (max: number) => z.string().trim().max(max).transform((v) => v || null);
/** Field terjemahan English: boleh tidak dikirim sama sekali. */
const optionalEn = (max: number) => z.string().trim().max(max).default("").transform((v) => v || null);

export const serviceSchema = z.object({
  name: z.string().trim().min(1, "Nama layanan wajib diisi.").max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug hanya huruf kecil, angka, dan tanda hubung.")
    .max(80),
  description: optionalText(4000),
  nameEn: optionalEn(120),
  descriptionEn: optionalEn(4000),
  durationMinutes: z.coerce.number().int("Durasi harus bilangan bulat.").min(5, "Minimal 5 menit.").max(480, "Maksimal 480 menit."),
  price: z.coerce.number().int("Tarif dalam Rupiah tanpa desimal.").min(0, "Tarif tidak boleh negatif.").max(1_000_000_000),
  sortOrder: z.coerce.number().int().min(0).max(9999),
});

export const doctorSchema = z.object({
  fullName: z.string().trim().min(1, "Nama dokter wajib diisi.").max(120),
  specialty: z.string().trim().min(1, "Spesialisasi wajib diisi.").max(120),
  bio: optionalText(4000),
  specialtyEn: optionalEn(120),
  bioEn: optionalEn(4000),
  licenseNumber: optionalText(64),
  profileId: z.union([z.literal(""), z.uuid()]).transform((v) => v || null),
});

const time = z.string().regex(TIME_RE, "Format jam HH:MM.");
const optionalDate = z
  .string()
  .trim()
  .refine((v) => v === "" || (DATE_RE.test(v) && isRealDate(v)), "Tanggal tidak valid.")
  .transform((v) => v || null);

export const scheduleSchema = z
  .object({
    dayOfWeek: z.coerce.number().int().min(0).max(6),
    startTime: time,
    endTime: time,
    slotIntervalMinutes: z.coerce.number().int().min(5, "Minimal 5 menit.").max(240, "Maksimal 240 menit."),
    effectiveFrom: optionalDate,
    effectiveUntil: optionalDate,
  })
  .refine((v) => toMinutes(v.startTime) < toMinutes(v.endTime), { path: ["endTime"], message: "Jam selesai harus setelah jam mulai." })
  .refine((v) => toMinutes(v.endTime) - toMinutes(v.startTime) >= v.slotIntervalMinutes, {
    path: ["slotIntervalMinutes"],
    message: "Rentang jam harus minimal satu interval slot.",
  })
  .refine((v) => !v.effectiveFrom || !v.effectiveUntil || v.effectiveFrom <= v.effectiveUntil, {
    path: ["effectiveUntil"],
    message: "Tanggal berakhir harus setelah tanggal mulai.",
  });

export const exceptionSchema = z
  .object({
    date: z.string().refine((v) => isRealDate(v), "Tanggal tidak valid."),
    kind: z.enum(["CLOSED_ALL_DAY", "CLOSED_HOURS", "SPECIAL_HOURS"]),
    startTime: z.string(),
    endTime: z.string(),
    reason: z.string().trim().max(500).transform((v) => v || null),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "CLOSED_ALL_DAY") return;
    if (!TIME_RE.test(v.startTime)) ctx.addIssue({ code: "custom", path: ["startTime"], message: "Jam mulai wajib diisi (HH:MM)." });
    if (!TIME_RE.test(v.endTime)) ctx.addIssue({ code: "custom", path: ["endTime"], message: "Jam selesai wajib diisi (HH:MM)." });
    if (TIME_RE.test(v.startTime) && TIME_RE.test(v.endTime) && toMinutes(v.startTime) >= toMinutes(v.endTime)) {
      ctx.addIssue({ code: "custom", path: ["endTime"], message: "Jam selesai harus setelah jam mulai." });
    }
  });

export const idSchema = z.uuid("ID tidak valid.");
