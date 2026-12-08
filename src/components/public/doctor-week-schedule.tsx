"use client";

import { useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "@/components/i18n/link";
import { todayInClinic } from "@/features/schedules/logic";
import { dateRange } from "@/features/bookings/time";
import { formatTime } from "@/lib/format";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";

type Block = { day_of_week: number; start_time: string; end_time: string };

const noopSubscribe = () => () => {};

/** Senin pada minggu yang memuat `date` (YYYY-MM-DD, kalender klinik). */
function mondayOf(date: string): string {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
  return shift(date, -((dow + 6) % 7));
}

function shift(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Tabel jadwal praktik mingguan (Sen–Min) dari jadwal rutin dokter.
 * Hanya pola mingguan: ketersediaan slot sebenarnya dicek ulang di wizard /booking.
 */
export function DoctorWeekSchedule({ doctorId, schedules, bookingEnabled }: {
  doctorId: string;
  schedules: Block[];
  bookingEnabled: boolean;
}) {
  const { t, locale } = useI18n();
  const p = t.doctors.profile;
  // "Hari ini" dihitung di browser agar halaman tetap bisa di-prerender.
  const today = useSyncExternalStore(noopSubscribe, () => todayInClinic(), () => "");
  const [offset, setOffset] = useState(0);

  const base = today ? mondayOf(today) : null;
  const week = base ? dateRange(shift(base, offset * 7), 7) : [];
  const rows = [...new Map(schedules.map((s) => [`${s.start_time}|${s.end_time}`, s])).values()]
    .sort((a, b) => a.start_time.localeCompare(b.start_time) || a.end_time.localeCompare(b.end_time));

  const intl = locale === "en" ? "en-GB" : "id-ID";
  const fmt = (d: string, o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(intl, { ...o, timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const rangeLabel = week.length
    ? `${fmt(week[0], { day: "numeric", month: "short" })} – ${fmt(week[6], { day: "numeric", month: "short", year: "numeric" })}`
    : "…";

  const navBtn = "flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface hover:bg-mint disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={navBtn} onClick={() => setOffset((o) => o - 1)} disabled={offset <= 0} aria-label={p.prevWeek}>
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
        <p className="min-w-40 text-center text-sm font-semibold" aria-live="polite">{rangeLabel}</p>
        <button type="button" className={navBtn} onClick={() => setOffset((o) => o + 1)} disabled={offset >= 3} aria-label={p.nextWeek}>
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
        <button type="button" onClick={() => setOffset(0)} aria-pressed={offset === 0}
          className={cn("h-10 rounded-xl px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            offset === 0 ? "bg-primary-deep text-white" : "border border-border bg-surface hover:bg-mint")}>
          {p.thisWeek}
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="bg-background">
            <tr>
              <th scope="col" className="px-4 py-3 text-left font-semibold">{p.time}</th>
              {week.map((d) => (
                <th key={d} scope="col" className={cn("px-2 py-3 text-center font-semibold", d === today && "text-primary")}>
                  {fmt(d, { weekday: "short" })}
                  <span className="block text-xs font-normal text-muted">{fmt(d, { day: "numeric", month: "numeric" })}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => {
              const time = `${formatTime(r.start_time)} – ${formatTime(r.end_time)}`;
              return (
                <tr key={time}>
                  <th scope="row" className="whitespace-nowrap px-4 py-3 text-left font-medium">{time}</th>
                  {week.map((d) => {
                    const dow = new Date(`${d}T00:00:00Z`).getUTCDay();
                    const practices = schedules.some((s) => s.day_of_week === dow && s.start_time === r.start_time && s.end_time === r.end_time);
                    if (!practices) return <td key={d} className="px-2 py-3 text-center text-muted"><span aria-label={p.notPracticing}>–</span></td>;
                    const past = today !== "" && d < today;
                    const pill = "inline-block rounded-full px-3 py-1 text-xs font-semibold";
                    return (
                      <td key={d} className="px-2 py-3 text-center">
                        {past || !bookingEnabled ? (
                          <span className={cn(pill, "bg-border/60 text-muted")}>{past ? p.past : p.available}</span>
                        ) : (
                          <Link href={`/booking?dokter=${doctorId}&tanggal=${d}`} aria-label={p.bookSlot(fmt(d, { weekday: "long", day: "numeric", month: "long" }), time)}
                            className={cn(pill, "bg-mint text-primary-deep hover:bg-primary hover:text-white")}>
                            {p.available}
                          </Link>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-wrap gap-4 text-xs text-muted">
        <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-primary/60" aria-hidden />{p.available}</li>
        <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-border" aria-hidden />{p.notPracticing}</li>
      </ul>
      <p className="text-xs text-muted">{t.doctors.scheduleNote}</p>
    </div>
  );
}
