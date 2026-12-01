import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, Stethoscope } from "lucide-react";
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

export default async function HomePage() {
  const [{ hero, highlights, clinic }, services, doctors, faqs] = await Promise.all([
    getSettings(),
    getActiveServices(),
    getActiveDoctors(),
    getPublishedFaqs(),
  ]);
  const heroImage = mediaUrl(hero.imagePath);

  return (
    <PublicShell>
      <section className="bg-gradient-to-b from-mint to-background">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div className="space-y-6">
            <h1 className="text-4xl font-bold leading-tight tracking-tight md:text-5xl">{hero.title}</h1>
            {hero.subtitle ? <p className="max-w-lg text-lg text-muted">{hero.subtitle}</p> : null}
            <div className="flex flex-col items-start gap-3 sm:flex-row">
              <BookingCta />
              <Link href="/layanan" className={buttonVariants({ variant: "outline", size: "lg" })}>Lihat Layanan</Link>
            </div>
          </div>
          <div className="relative hidden aspect-[4/3] overflow-hidden rounded-[2rem] bg-primary/10 md:block">
            {heroImage ? (
              <Image src={heroImage} alt={hero.imageAlt} fill priority sizes="50vw" className="object-cover" />
            ) : (
              <div aria-hidden className="flex h-full items-center justify-center">
                <Stethoscope className="h-32 w-32 text-primary/40" />
              </div>
            )}
          </div>
        </div>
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
