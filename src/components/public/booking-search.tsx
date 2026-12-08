"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDays } from "lucide-react";
import { todayInClinic } from "@/features/schedules/logic";
import { dateRange } from "@/features/bookings/time";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { Select } from "@/components/ui/form";
import { cn } from "@/lib/utils";

type CatalogService = { slug: string; name: string; doctors: { id: string; full_name: string }[] };

const noopSubscribe = () => () => {};

/**
 * Widget "Booking Konsultasi" di beranda. Hanya menyusun query string untuk wizard /booking
 * (`layanan`, `dokter`, `tanggal`); wizard yang memvalidasi ulang semua pilihan.
 */
export function BookingSearch({ services, windowDays, enabled }: {
  services: CatalogService[];
  /** Jumlah hari yang bisa dipilih di wizard (termasuk hari ini). */
  windowDays: number;
  enabled: boolean;
}) {
  const router = useRouter();
  const { t, href } = useI18n();
  const [slug, setSlug] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState("");
  // "Hari ini" dihitung di browser (zona klinik) agar halaman tetap bisa di-prerender.
  const today = useSyncExternalStore(noopSubscribe, () => todayInClinic(), () => "");
  const range = today ? dateRange(today, Math.max(1, windowDays)) : [];

  const service = services.find((s) => s.slug === slug);
  const doctors = service ? service.doctors : [];

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (service) params.set("layanan", service.slug);
    if (service && doctors.some((d) => d.id === doctorId)) params.set("dokter", doctorId);
    if (date) params.set("tanggal", date);
    const qs = params.toString();
    router.push(href(qs ? `/booking?${qs}` : "/booking"));
  }

  const field = "h-12 rounded-xl bg-surface";
  return (
    <form onSubmit={submit} aria-labelledby="booking-search-title" className="rounded-[1.25rem] border border-border bg-surface p-5 shadow-[0_12px_40px_rgb(16_24_40/0.08)] md:p-6">
      <h2 id="booking-search-title" className="mb-4 flex items-center gap-2 text-lg font-bold">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary"><CalendarDays className="h-5 w-5" aria-hidden /></span>
        {t.search.title}
      </h2>
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr_auto]">
        <div>
          <label htmlFor="bs-layanan" className="sr-only">{t.search.chooseService}</label>
          <Select id="bs-layanan" className={field} value={slug} disabled={!enabled}
            onChange={(e) => { setSlug(e.target.value); setDoctorId(""); }}>
            <option value="">{t.search.serviceOption}</option>
            {services.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
          </Select>
        </div>
        <div>
          <label htmlFor="bs-dokter" className="sr-only">{t.search.chooseDoctor}</label>
          <Select id="bs-dokter" className={field} value={doctorId} disabled={!enabled || !service}
            onChange={(e) => setDoctorId(e.target.value)}>
            <option value="">{service ? t.search.doctorOption : t.search.doctorOptionFirst}</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
          </Select>
        </div>
        <div>
          <label htmlFor="bs-tanggal" className="sr-only">{t.search.chooseDate}</label>
          <input
            id="bs-tanggal"
            type="date"
            value={date}
            min={range[0]}
            max={range[range.length - 1]}
            disabled={!enabled}
            onChange={(e) => setDate(e.target.value)}
            className={cn(
              "w-full rounded-xl border border-border px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
              field,
              !date && "text-muted",
            )}
          />
        </div>
        <Button type="submit" size="lg" disabled={!enabled} className="h-12 rounded-xl px-6">
          {t.search.submit} <ArrowRight className="h-4 w-4" aria-hidden />
        </Button>
      </div>
      {!enabled ? <p className="mt-3 text-sm text-muted">{t.search.closed}</p> : null}
    </form>
  );
}
