import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, HeartPulse, ShieldCheck, Stethoscope, UserRound } from "lucide-react";
import { getActiveDoctors, getActiveServices, getPublishedFaqs, getSettings } from "@/features/public/queries";
import { mediaUrl } from "@/features/cms/media";
import { PublicShell } from "@/components/layout/public-shell";
import { BookingCta } from "@/components/public/booking-cta";
import { DoctorCard, ServiceCard } from "@/components/public/catalog-cards";
import { ContactInfo } from "@/components/public/contact-info";
import { FaqList } from "@/components/public/faq-list";
import { Section } from "@/components/public/section";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

const HERO_ICONS = [UserRound, Clock, ShieldCheck, HeartPulse];

export default async function HomePage() {
  const [{ hero, highlights, clinic }, services, doctors, faqs] = await Promise.all([
    getSettings(),
    getActiveServices(),
    getActiveDoctors(),
    getPublishedFaqs(),
  ]);
  const heroImage = mediaUrl(hero.imagePath);
  const heroMobileImage = mediaUrl(hero.mobileImagePath);

  return (
    <PublicShell>
      <section className="relative overflow-hidden bg-mint">
        {/* Desktop: foto penuh di belakang, teks di kiri di atas gradasi putih */}
        {heroImage ? (
          <Image src={heroImage} alt={hero.imageAlt} fill priority sizes="100vw" className="hidden object-cover object-[70%_center] md:block" />
        ) : null}
        <div aria-hidden className="absolute inset-0 hidden bg-gradient-to-r from-white via-white/85 to-white/0 md:block md:via-35% md:to-60%" />

        {/* Mobile: foto potret di atas, memudar ke konten */}
        {heroMobileImage ? (
          <div className="relative aspect-[4/5] max-h-[70vh] w-full md:hidden">
            <Image src={heroMobileImage} alt={hero.imageAlt} fill priority sizes="100vw" className="object-cover object-top" />
            <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-mint to-transparent" />
          </div>
        ) : null}

        <div className="relative mx-auto max-w-6xl px-4 pb-14 pt-6 md:py-24 lg:py-28">
          <div className="max-w-xl space-y-6">
            <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              {hero.title}
              {hero.titleHighlight ? <span className="block text-primary">{hero.titleHighlight}</span> : null}
            </h1>
            {hero.subtitle ? <p className="max-w-lg text-lg text-foreground/75 md:text-xl">{hero.subtitle}</p> : null}

            {highlights.items.length ? (
              <ul className="grid max-w-lg grid-cols-4 gap-2 sm:gap-3">
                {highlights.items.slice(0, 4).map((h, i) => {
                  const Icon = HERO_ICONS[i];
                  return (
                    <li key={h.title} className="flex flex-col items-center gap-2 rounded-2xl border border-primary/15 bg-white/80 px-1 py-3 text-center shadow-sm backdrop-blur">
                      <Icon className="h-6 w-6 text-primary sm:h-7 sm:w-7" aria-hidden />
                      <span className="text-[11px] font-medium leading-tight sm:text-sm">{h.title}</span>
                    </li>
                  );
                })}
              </ul>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <BookingCta />
              <Link href="/layanan" className={buttonVariants({ variant: "ghost", size: "lg" })}>
                Lihat Layanan <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>
        </div>

        {!heroImage ? (
          <div aria-hidden className="pointer-events-none absolute right-10 top-1/2 hidden -translate-y-1/2 md:block">
            <Stethoscope className="h-48 w-48 text-primary/20" />
          </div>
        ) : null}
      </section>

      <Section title="Layanan unggulan" more={services.length > 3 ? { href: "/layanan", label: "Semua layanan →" } : undefined}>
        {services.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.slice(0, 3).map((s) => <ServiceCard key={s.id} service={s} />)}
          </div>
        ) : (
          <EmptyState title="Belum ada layanan" description="Layanan akan tampil setelah ditambahkan admin." />
        )}
      </Section>

      <Section title="Dokter kami" more={doctors.length > 4 ? { href: "/dokter", label: "Semua dokter →" } : undefined}>
        {doctors.length ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {doctors.slice(0, 4).map((d) => <DoctorCard key={d.id} doctor={d} />)}
          </div>
        ) : (
          <EmptyState title="Belum ada dokter" description="Profil dokter akan tampil setelah ditambahkan admin." />
        )}
      </Section>

      {highlights.items.length ? (
        <Section title={`Mengapa ${clinic.name}`}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {highlights.items.map((h) => (
              <Card key={h.title}>
                <CardContent className="space-y-2">
                  <CheckCircle2 className="h-6 w-6 text-primary" aria-hidden />
                  <p className="font-semibold">{h.title}</p>
                  {h.text ? <p className="text-sm text-muted">{h.text}</p> : null}
                </CardContent>
              </Card>
            ))}
          </div>
        </Section>
      ) : null}

      {faqs.length ? (
        <Section title="Pertanyaan umum" more={faqs.length > 5 ? { href: "/faq", label: "Semua FAQ →" } : undefined}>
          <FaqList items={faqs.slice(0, 5)} />
        </Section>
      ) : null}

      <Section title="Hubungi kami">
        <ContactInfo clinic={clinic} />
      </Section>
    </PublicShell>
  );
}
