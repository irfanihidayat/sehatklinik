import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { TAGS } from "@/features/public/cache-tags";

export type PaymentOption = "FULL" | "DEPOSIT" | "ONSITE";

export type BookingRules = {
  bookingEnabled: boolean;
  maxAdvanceDays: number;
  minAdvanceMinutes: number;
  pendingExpiryMinutes: number;
  allowPatientCancel: boolean;
  allowPatientReschedule: boolean;
  cancelBeforeMinutes: number;
  rescheduleLimit: number;
  paymentMode: string;
  allowPayAtClinic: boolean;
  depositType: "PERCENTAGE" | "FIXED";
  depositValue: number;
};

const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const str = (v: unknown, d: string) => (typeof v === "string" ? v : d);

/**
 * Aturan booking untuk TAMPILAN (opsi yang ditawarkan, tombol yang muncul).
 * Keputusan final selalu dibuat ulang di fungsi SQL — nilai ini tidak dipercaya untuk otorisasi.
 */
export async function getBookingRules(): Promise<BookingRules> {
  "use cache";
  cacheTag(TAGS.rules);
  cacheLife("hours");
  const { data } = await createPublicClient().from("clinic_rules").select("key, value_json");
  const m = new Map((data ?? []).map((r) => [r.key, r.value_json]));
  const depositType = str(m.get("deposit_type"), "PERCENTAGE");
  return {
    bookingEnabled: bool(m.get("booking_enabled"), true),
    maxAdvanceDays: num(m.get("max_advance_days"), 30),
    minAdvanceMinutes: num(m.get("min_advance_minutes"), 120),
    pendingExpiryMinutes: num(m.get("pending_payment_expiry_minutes"), 30),
    allowPatientCancel: bool(m.get("allow_patient_cancel"), true),
    allowPatientReschedule: bool(m.get("allow_patient_reschedule"), true),
    cancelBeforeMinutes: num(m.get("cancel_before_minutes"), 720),
    rescheduleLimit: num(m.get("reschedule_limit"), 1),
    paymentMode: str(m.get("payment_mode"), "FULL"),
    allowPayAtClinic: bool(m.get("allow_pay_at_clinic"), false),
    depositType: depositType === "FIXED" ? "FIXED" : "PERCENTAGE",
    depositValue: num(m.get("deposit_value"), 50),
  };
}
