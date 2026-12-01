import { z } from "zod";
import { ISO_WITH_OFFSET } from "./time.ts";
import { phoneSchema } from "../../lib/validations/auth.ts";

const isoInstant = z.string().regex(ISO_WITH_OFFSET, "Waktu harus ISO 8601 dengan zona waktu.");

export const createBookingSchema = z.object({
  serviceId: z.uuid(),
  doctorId: z.uuid(),
  start: isoInstant,
  paymentOption: z.enum(["FULL", "DEPOSIT", "ONSITE"]),
  notes: z.string().trim().max(500, "Catatan maksimal 500 karakter."),
});

export const rescheduleSchema = z.object({ bookingId: z.uuid(), start: isoInstant });
export const cancelSchema = z.object({ bookingId: z.uuid(), reason: z.string().trim().max(500) });
export const transitionSchema = z.object({
  bookingId: z.uuid(),
  to: z.enum(["CHECKED_IN", "IN_PROGRESS", "COMPLETED", "NO_SHOW"]),
  reason: z.string().trim().max(500),
});

export const patientProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Nama minimal 2 karakter.").max(120),
  phone: phoneSchema,
  dateOfBirth: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Tanggal tidak valid.")
    .transform((v) => v || null),
  gender: z.enum(["", "L", "P"]).transform((v) => v || null),
});
