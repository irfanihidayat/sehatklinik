import Image from "next/image";
import Link from "next/link";
import { Clock, HeartHandshake, ShieldCheck, UserRound } from "lucide-react";
import { getActiveDoctors, getActiveServices, getBookingCatalog, getSettings } from "@/features/public/queries";
import { getBookingRules } from "@/features/bookings/rules";
import { mediaUrl } from "@/features/cms/media";
import { PublicShell } from "@/components/layout/public-shell";
import { BookingCta } from "@/components/public/booking-cta";
import { BookingSearch } from "@/components/public/booking-search";
import { DoctorCard, ServiceCard, ServiceRowCard } from "@/components/public/catalog-cards";
import { Section } from "@/components/public/section";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

const FEATURE_ICONS = [UserRound, Clock, ShieldCheck, HeartHandshake];

export default async function HomePage() {
  const [{ hero, highlights }, services, doctors, catalog, rules] = await Promise.all([
    getSettings(),
    getActiveServices(),
    getActiveDoctors(),
    getBookingCatalog(),
    getBookingRules(),
  ]);
  // Desain hero memakai potret dokter "cut-out" lokal (public/images). Foto hero CMS (lanskap) tidak cocok
  // dengan komposisi ini.
  const features = highlights.items.slice(0, 4);
  // Gambar hero dari CMS (Admin → CMS → Beranda); foto bawaan hanya bila CMS belum diisi.
  const FALLBACK_HERO = "/images/hero-doctor.webp";
  const desktopHero = mediaUrl(hero.imagePath) ?? FALLBACK_HERO;
  const mobileHero = mediaUrl(hero.mobileImagePath) ?? mediaUrl(hero.imagePath) ?? FALLBACK_HERO;
  const heroAlt = hero.imageAlt || "Dokter SehatinYuk";
  const bookableDoctorIds = new Set(catalog.flatMap((s) => s.doctors.map((d) => d.id)));

  return (
    <PublicShell>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#e3f5ec] via-[#f1faf6] to-surface">
        {/* Gambar hero sebagai latar penuh section */}
        <Image src={mobileHero} alt={heroAlt} fill priority sizes="100vw" className="object-cover object-top md:hidden" />
        <Image src={desktopHero} alt={heroAlt} fill priority sizes="100vw" className="hidden object-cover object-[center_18%] md:block" />
        {/* Lapisan gradasi agar teks tetap terbaca di atas foto */}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#f1faf6] from-35% via-[#f1faf6]/80 via-50% to-transparent to-70% md:bg-gradient-to-r md:from-[#f1faf6] md:from-0% md:via-[#f1faf6]/70 md:via-40% md:to-transparent md:to-65%" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-surface/90 to-transparent" />
        <div className="relative mx-auto max-w-6xl px-4">
          <div className="relative z-10 space-y-5 pb-28 pt-[82vw] sm:max-w-md md:max-w-xl md:pb-40 md:pt-24">
            <h1 className="text-[1.75rem] font-extrabold leading-[1.1] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              {hero.title}
              {hero.titleHighlight ? <span className="block text-primary">{hero.titleHighlight}</span> : null}
            </h1>
            {hero.subtitle ? <p className="text-sm text-foreground/80 sm:text-lg md:max-w-md">{hero.subtitle}</p> : null}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <BookingCta size="lg" />
              <Link href="/layanan" className={buttonVariants({ variant: "outline", size: "lg", className: "hidden rounded-full border-primary bg-white/70 px-7 text-primary backdrop-blur hover:bg-mint sm:inline-flex" })}>
                Lihat Layanan
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Booking Konsultasi */}
      <div className="relative z-10 mx-auto -mt-16 max-w-6xl px-4 md:-mt-24">
        <BookingSearch
          services={catalog.map((s) => ({ slug: s.slug, name: s.name, doctors: s.doctors.map((d) => ({ id: d.id, full_name: d.full_name })) }))}
          windowDays={Math.min(rules.maxAdvanceDays + 1, 14)}
          enabled={rules.bookingEnabled}
        />
      </div>

      {/* Keunggulan */}
      {features.length ? (
        <div className="mx-auto mt-6 max-w-6xl px-4">
          <ul className="grid grid-cols-4 divide-x divide-border rounded-[var(--radius-card)] border border-border bg-surface py-4 shadow-[var(--shadow-soft)]">
            {features.map((h, i) => {
              const Icon = FEATURE_ICONS[i];
              return (
                <li key={h.title} className="flex flex-col items-center gap-2 px-1 text-center">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary md:h-11 md:w-11">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="text-[11px] font-medium leading-tight md:text-sm">{h.title}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <Section center title="Layanan Kami" intro="Berbagai layanan kesehatan untuk Anda dan keluarga"
        more={services.length > 4 ? { href: "/layanan", label: "Semua layanan →" } : undefined}>
        {services.length ? (
          <>
            <ul className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:hidden">
              {services.map((s) => (
                <li key={s.id} className="w-[88%] shrink-0 snap-center"><ServiceRowCard service={s} /></li>
              ))}
            </ul>
            <div className="hidden gap-5 sm:grid sm:grid-cols-2 lg:grid-cols-4">
              {services.slice(0, 4).map((s) => <ServiceCard key={s.id} service={s} showDescription={false} />)}
            </div>
          </>
        ) : (
          <EmptyState title="Belum ada layanan" description="Layanan akan tampil setelah ditambahkan admin." />
        )}
      </Section>

      <Section center title="Dokter Kami" intro="Tim dokter berpengalaman dan terpercaya" className="pt-0 md:pt-0"
        more={doctors.length > 4 ? { href: "/dokter", label: "Semua dokter →" } : undefined}>
        {doctors.length ? (
          <ul className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
            {doctors.slice(0, 4).map((d) => (
              <li key={d.id} className="w-[78%] shrink-0 snap-center sm:w-auto">
                <DoctorCard doctor={d} bookable={rules.bookingEnabled && bookableDoctorIds.has(d.id)} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Belum ada dokter" description="Profil dokter akan tampil setelah ditambahkan admin." />
        )}
      </Section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-12 md:pb-16">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#cdeedd] via-[#e3f6ec] to-[#c4ead6]">
          <div className="relative z-10 max-w-[58%] space-y-3 p-6 md:max-w-md md:p-10">
            <h2 className="text-xl font-bold leading-tight tracking-tight md:text-3xl">Sehat Lebih Mudah Bersama SehatinYuk</h2>
            <p className="hidden text-sm text-foreground/75 sm:block md:text-base">Booking online, bayar mudah, dapat notifikasi langsung ke WhatsApp Anda.</p>
            <BookingCta size="md" className="pt-1" />
          </div>
          <div className="absolute inset-y-0 right-0 w-[48%] md:w-[45%]">
            <Image
              src="/images/family-cta.webp"
              alt="Keluarga tersenyum bersama"
              fill
              sizes="(min-width: 768px) 520px, 50vw"
              className="object-cover object-center [mask-image:linear-gradient(to_right,transparent,black_30%)]"
            />
          </div>
        </div>
      </section>

      {/*
        Testimoni Pasien (ada di mockup) sengaja tidak ditampilkan: belum ada sumber data testimoni
        nyata, dan testimoni/rating karangan tidak boleh ditampilkan. Tambahkan bagian ini hanya bila
        modul testimoni dengan data asli (dan izin pasien) sudah tersedia.
      */}
    </PublicShell>
  );
}
