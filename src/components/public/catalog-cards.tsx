import Image from "next/image";
import Link from "@/components/i18n/link";
import { getI18n } from "@/i18n/server";
import { ArrowRight, Baby, ClipboardCheck, HeartPulse, Bandage, Stethoscope, Syringe } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { formatRupiah } from "@/lib/format";
import { DoctorAvatar } from "./doctor-avatar";

type ServiceLite = { name: string; slug: string; description: string | null; duration_minutes: number; price: number };

/** Ikon dekoratif berdasarkan kata kunci slug layanan. */
export function ServiceIcon({ slug, className }: { slug: string; className?: string }) {
  if (/vaksin/.test(slug)) return <Syringe className={className} aria-hidden />;
  if (/check|cek|mcu/.test(slug)) return <ClipboardCheck className={className} aria-hidden />;
  if (/anak/.test(slug)) return <Baby className={className} aria-hidden />;
  if (/luka/.test(slug)) return <Bandage className={className} aria-hidden />;
  if (/dalam|jantung/.test(slug)) return <HeartPulse className={className} aria-hidden />;
  return <Stethoscope className={className} aria-hidden />;
}

export async function ServiceCard({ service, showDescription = true }: { service: ServiceLite; showDescription?: boolean }) {
  const { t } = await getI18n();
  return (
    <div className="group relative flex h-full flex-col items-center gap-2 rounded-[var(--radius-card)] border border-border bg-gradient-to-b from-mint/70 to-surface p-5 text-center shadow-[var(--shadow-soft)] transition-shadow hover:shadow-md">
      <span className="mb-1 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <ServiceIcon slug={service.slug} className="h-6 w-6" />
      </span>
      <h3 className="font-semibold">{service.name}</h3>
      {showDescription && service.description ? <p className="line-clamp-2 text-sm text-muted">{service.description}</p> : null}
      <p className="text-lg font-bold text-foreground">{formatRupiah(service.price)}</p>
      <p className="-mt-2 text-xs text-muted">{t.common.approxMinutes(service.duration_minutes)}</p>
      <Link
        href={`/layanan/${service.slug}`}
        className="mt-auto flex items-center gap-1 pt-2 text-sm font-semibold text-primary after:absolute after:inset-0 after:rounded-[var(--radius-card)] hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
      >
        {t.common.seeDetail} <ArrowRight className="h-4 w-4" aria-hidden />
        <span className="sr-only">{service.name}</span>
      </Link>
    </div>
  );
}

/** Varian horizontal (mobile) dengan gambar di kiri, seperti mockup. */
export async function ServiceRowCard({ service }: { service: ServiceLite }) {
  const { t } = await getI18n();
  return (
    <div className="relative flex h-full items-center gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-3 shadow-[var(--shadow-soft)]">
      <div className="relative h-24 w-28 shrink-0 overflow-hidden rounded-xl bg-mint">
        <Image src="/images/service-stethoscope.jpg" alt="" fill sizes="112px" className="object-cover" />
      </div>
      <div className="min-w-0 space-y-0.5">
        <h3 className="font-semibold leading-snug">{service.name}</h3>
        <p className="text-lg font-bold">{formatRupiah(service.price)}</p>
        <p className="text-xs text-muted">{t.common.approxMinutes(service.duration_minutes)}</p>
        <Link
          href={`/layanan/${service.slug}`}
          className="flex items-center gap-1 pt-1 text-sm font-semibold text-primary after:absolute after:inset-0 after:rounded-[var(--radius-card)] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          {t.common.seeDetail} <ArrowRight className="h-4 w-4" aria-hidden />
          <span className="sr-only">{service.name}</span>
        </Link>
      </div>
    </div>
  );
}

export async function DoctorCard({ doctor, bookable = true }: {
  doctor: { id: string; full_name: string; specialty: string; photo_path: string | null };
  bookable?: boolean;
}) {
  const { t } = await getI18n();
  return (
    <div className="relative flex h-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface p-3 shadow-[var(--shadow-soft)] transition-shadow hover:shadow-md">
      <Link href={`/dokter/${doctor.id}`} tabIndex={-1} aria-hidden>
        <DoctorAvatar name={doctor.full_name} alt={t.common.photoOf(doctor.full_name)} photoPath={doctor.photo_path} className="aspect-[4/3] rounded-xl" sizes="(min-width: 1024px) 300px, (min-width: 640px) 45vw, 90vw" />
      </Link>
      <div className="flex flex-1 flex-col items-center gap-1 px-2 pb-2 pt-4 text-center">
        <Link href={`/dokter/${doctor.id}`} className="font-semibold hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {doctor.full_name}
        </Link>
        <p className="text-sm text-muted">{doctor.specialty}</p>
        {bookable ? (
          <Link
            href={`/booking?dokter=${encodeURIComponent(doctor.id)}`}
            className={buttonVariants({ size: "sm", className: "mt-3 rounded-full px-5" })}
          >
            {t.doctors.bookDoctor}<span className="sr-only"> {doctor.full_name}</span>
          </Link>
        ) : null}
      </div>
    </div>
  );
}
