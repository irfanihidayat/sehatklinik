import { z } from "zod";

/*
 * Skema aturan klinik (docs/BOOKING_PAYMENT_RULES.md §1). Nilai divalidasi di server;
 * tidak ada nilai yang dapat dieksekusi. Batas dipilih agar tidak merusak perhitungan slot.
 */

const bool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const int = (min: number, max: number, label: string) =>
  z.coerce.number({ message: `${label} harus angka.` }).int(`${label} harus bilangan bulat.`)
    .min(min, `${label} minimal ${min}.`).max(max, `${label} maksimal ${max}.`);

export const bookingRulesSchema = z.object({
  booking_enabled: bool,
  min_advance_minutes: int(0, 10080, "Jarak minimal booking"),
  max_advance_days: int(1, 365, "Maksimal hari ke depan"),
  default_slot_interval_minutes: int(5, 240, "Interval slot default"),
  pending_payment_expiry_minutes: int(5, 1440, "Batas waktu pembayaran"),
}).refine((v) => v.min_advance_minutes < v.max_advance_days * 1440, {
  path: ["min_advance_minutes"],
  message: "Jarak minimal booking harus lebih kecil dari rentang hari booking.",
});

export const PAYMENT_MODES = ["FULL", "DEPOSIT_FIXED", "DEPOSIT_PERCENTAGE", "ONSITE", "FULL_OR_DEPOSIT"] as const;

export const paymentRulesSchema = z.object({
  payment_mode: z.enum(PAYMENT_MODES, { message: "Mode pembayaran tidak valid." }),
  allow_pay_at_clinic: bool,
  deposit_type: z.enum(["PERCENTAGE", "FIXED"]),
  deposit_value: int(1, 100_000_000, "Nilai DP"),
}).superRefine((v, ctx) => {
  const type = v.payment_mode === "DEPOSIT_FIXED" ? "FIXED" : v.payment_mode === "DEPOSIT_PERCENTAGE" ? "PERCENTAGE" : v.deposit_type;
  const usesDeposit = v.payment_mode !== "FULL" && v.payment_mode !== "ONSITE";
  if (usesDeposit && type === "PERCENTAGE" && v.deposit_value > 100) {
    ctx.addIssue({ code: "custom", path: ["deposit_value"], message: "DP persentase maksimal 100." });
  }
});

export const cancellationRulesSchema = z.object({
  allow_patient_cancel: bool,
  cancel_before_minutes: int(0, 10080, "Batas pembatalan"),
  allow_patient_reschedule: bool,
  reschedule_limit: int(0, 10, "Batas reschedule"),
});

export const RULE_GROUPS = {
  booking: bookingRulesSchema,
  payment: paymentRulesSchema,
  cancellation: cancellationRulesSchema,
} as const;
export type RuleGroup = keyof typeof RULE_GROUPS;

/** Kunci yang diubah (perbandingan nilai JSON). */
export function changedKeys(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  return Object.keys(after).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
}
