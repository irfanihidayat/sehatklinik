/**
 * Logika jadwal murni (tanpa I/O) — dipakai validasi server dan unit test.
 * Konvensi day_of_week: 0 = Minggu … 6 = Sabtu.
 */
import { CLINIC_TIMEZONE } from "../../lib/utils.ts";

export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function toMinutes(time: string): number {
  const [h, m] = time.slice(0, 5).split(":").map(Number);
  return h * 60 + m;
}

export type WeeklyBlock = {
  id?: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_active: boolean;
  effective_from: string | null;
  effective_until: string | null;
};

function periodsOverlap(a: WeeklyBlock, b: WeeklyBlock): boolean {
  const aFrom = a.effective_from ?? "0000-01-01";
  const aUntil = a.effective_until ?? "9999-12-31";
  const bFrom = b.effective_from ?? "0000-01-01";
  const bUntil = b.effective_until ?? "9999-12-31";
  return aFrom <= bUntil && bFrom <= aUntil;
}

/** Blok aktif lain yang bentrok dengan `candidate` (hari sama, jam & periode beririsan). */
export function findOverlap(candidate: WeeklyBlock, existing: WeeklyBlock[]): WeeklyBlock | undefined {
  if (!candidate.is_active) return undefined;
  const s = toMinutes(candidate.start_time);
  const e = toMinutes(candidate.end_time);
  return existing.find(
    (b) =>
      b.is_active &&
      b.id !== candidate.id &&
      b.day_of_week === candidate.day_of_week &&
      toMinutes(b.start_time) < e &&
      s < toMinutes(b.end_time) &&
      periodsOverlap(candidate, b),
  );
}

/** Tanggal hari ini di zona waktu klinik (YYYY-MM-DD). */
export function todayInClinic(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: CLINIC_TIMEZONE }).format(now);
}

/** Validasi tanggal kalender nyata (menolak 2026-02-30). */
export function isRealDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return d.toISOString().slice(0, 10) === value;
}
