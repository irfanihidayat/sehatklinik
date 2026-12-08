"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarX2, Loader2 } from "lucide-react";
import { clinicTimeOf, dateRange, formatClinicDate } from "@/features/bookings/time";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/client";

type Slot = { start: string; end: string };
type Result = { key: string } & ({ status: "error" } | { status: "ok"; slots: Slot[] });
type Load = { status: "loading" } | { status: "error" } | { status: "ok"; slots: Slot[] };

/**
 * Pilih tanggal (zona klinik) lalu slot dari /api/availability.
 * Tampilan ini hanya informasi; server memvalidasi ulang saat booking dibuat.
 */
export function SlotPicker({ doctorId, serviceId, today, days, value, onChange, initialDate }: {
  doctorId: string;
  serviceId: string;
  today: string;
  days: number;
  value: string | null;
  onChange: (start: string | null) => void;
  initialDate?: string;
}) {
  const { locale, t } = useI18n();
  const dates = dateRange(today, Math.max(1, Math.min(days, 31)));
  const [date, setDate] = useState(initialDate && dates.includes(initialDate) ? initialDate : dates[0]);
  const [reloadKey, setReloadKey] = useState(0);
  const stripRef = useRef<HTMLDivElement>(null);

  // Geser strip tanggal agar chip terpilih terlihat (mis. tanggal dari widget beranda di luar layar).
  useEffect(() => {
    const strip = stripRef.current;
    const chip = strip?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!strip || !chip) return;
    const left = chip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2;
    strip.scrollTo({ left: Math.max(0, left), behavior: "smooth" });
  }, [date]);
  const [result, setResult] = useState<Result | null>(null);
  // "Memuat" diturunkan dari kunci permintaan: hasil yang tidak cocok dengan pilihan saat ini dianggap belum ada.
  const key = `${doctorId}|${serviceId}|${date}|${reloadKey}`;
  const load: Load = result?.key === key ? result : { status: "loading" };

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ doctorId, serviceId, date });
    fetch(`/api/availability?${params}`, { signal: controller.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        const body = (await r.json()) as { slots: Slot[] };
        setResult({ key, status: "ok", slots: body.slots });
      })
      .catch((e: unknown) => {
        if ((e as Error).name !== "AbortError") setResult({ key, status: "error" });
      });
    return () => controller.abort();
  }, [doctorId, serviceId, date, key]);

  return (
    <div className="@container space-y-4">
      <div>
        <p className="mb-2 text-sm font-medium" id="date-label">{t.booking.date}</p>
        <div ref={stripRef} role="radiogroup" aria-labelledby="date-label" className="relative -mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
          {dates.map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={d === date}
              onClick={() => { setDate(d); onChange(null); }}
              className={cn(
                "flex min-w-16 shrink-0 flex-col items-center rounded-xl border px-3 py-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                d === date ? "border-primary bg-primary text-white" : "border-border bg-surface hover:bg-mint",
              )}
            >
              <span>{new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "id-ID", { weekday: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`))}</span>
              <span className="text-lg font-bold leading-tight">{Number(d.slice(8))}</span>
              <span>{new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "id-ID", { month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`))}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium" id="slot-label">{t.booking.availableTimes} · {formatClinicDate(date, "long", locale)} <span className="text-muted">(WIB)</span></p>
        {load.status === "loading" ? (
          <p role="status" className="flex items-center gap-2 py-6 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {t.booking.loadingSlots}</p>
        ) : load.status === "error" ? (
          <Alert tone="danger">
            {t.booking.slotsError}{" "}
            <Button variant="ghost" size="sm" onClick={() => setReloadKey((k) => k + 1)}>{t.common.retry}</Button>
          </Alert>
        ) : load.slots.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border py-8 text-center text-sm text-muted">
            <CalendarX2 className="h-6 w-6" aria-hidden />
            {t.booking.noSlots}
          </div>
        ) : (
          <div role="radiogroup" aria-labelledby="slot-label" className="grid grid-cols-3 gap-2 @lg:grid-cols-4 @2xl:grid-cols-6">
            {load.slots.map((s) => (
              <button
                key={s.start}
                type="button"
                role="radio"
                aria-checked={value === s.start}
                onClick={() => onChange(s.start)}
                className={cn(
                  "rounded-xl border py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  value === s.start ? "border-primary bg-primary text-white" : "border-border bg-surface hover:border-primary hover:bg-mint",
                )}
              >
                {clinicTimeOf(s.start, locale)}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
