/** Utilitas waktu booking (murni). Semua tampilan memakai zona waktu klinik. */
import { CLINIC_TIMEZONE } from "../../lib/utils.ts";

/** YYYY-MM-DD di zona klinik untuk sebuah instant. */
export function clinicDateOf(value: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: CLINIC_TIMEZONE }).format(new Date(value));
}

/** "08.30" di zona klinik. */
export function clinicTimeOf(value: string | Date): string {
  return new Intl.DateTimeFormat("id-ID", { timeZone: CLINIC_TIMEZONE, hour: "2-digit", minute: "2-digit", hour12: false })
    .format(new Date(value))
    .replace(":", ".");
}

/** n tanggal berurutan mulai `from` (YYYY-MM-DD), tanpa bergantung zona waktu mesin. */
export function dateRange(from: string, n: number): string[] {
  const start = new Date(`${from}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

/** Label tanggal (tanpa konversi zona; input adalah tanggal kalender klinik). */
export function formatClinicDate(date: string, style: "long" | "short" = "long"): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: style === "long" ? "long" : "short",
    day: "numeric",
    month: style === "long" ? "long" : "short",
    year: style === "long" ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** Tanggal + jam lengkap di zona klinik, mis. "Senin, 7 Desember 2026 · 08.30 WIB". */
export function formatAppointment(value: string | Date): string {
  return `${formatClinicDate(clinicDateOf(value))} · ${clinicTimeOf(value)} WIB`;
}

/** ISO dengan offset eksplisit wajib (menolak string ambigu tanpa zona). */
export const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
