import { CLINIC_TIMEZONE } from "./utils";

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

export const formatRupiah = (value: number | string) => rupiah.format(Number(value));

export const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] as const;

/** "08:00:00" → "08.00" (jam klinik, WIB). */
export const formatTime = (time: string) => time.slice(0, 5).replace(":", ".");

export function formatDateTime(value: string | Date, locale: "id" | "en" = "id") {
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: CLINIC_TIMEZONE,
  }).format(new Date(value));
}
