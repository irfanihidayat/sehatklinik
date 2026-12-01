/**
 * Pratinjau opsi & nominal pembayaran untuk UI — cermin dari logika create_booking (SQL).
 * HANYA untuk tampilan; nominal yang berlaku selalu dihitung ulang oleh database.
 */
export type PaymentOption = "FULL" | "DEPOSIT" | "ONSITE";

export function allowedPaymentOptions(mode: string, allowPayAtClinic: boolean): PaymentOption[] {
  const base: PaymentOption[] =
    mode === "DEPOSIT_FIXED" || mode === "DEPOSIT_PERCENTAGE" ? ["DEPOSIT"]
    : mode === "ONSITE" ? ["ONSITE"]
    : mode === "FULL_OR_DEPOSIT" ? ["FULL", "DEPOSIT"]
    : ["FULL"];
  return allowPayAtClinic && !base.includes("ONSITE") ? [...base, "ONSITE"] : base;
}

export function previewAmount(
  option: PaymentOption,
  price: number,
  rules: { paymentMode: string; depositType: "PERCENTAGE" | "FIXED"; depositValue: number },
): number {
  if (option !== "DEPOSIT") return price;
  const type = rules.paymentMode === "DEPOSIT_FIXED" ? "FIXED" : rules.paymentMode === "DEPOSIT_PERCENTAGE" ? "PERCENTAGE" : rules.depositType;
  const value = Math.max(rules.depositValue, 0);
  const amount = type === "FIXED" ? Math.min(value, price) : Math.round((price * Math.min(value, 100)) / 100);
  return amount > 0 ? amount : price;
}
