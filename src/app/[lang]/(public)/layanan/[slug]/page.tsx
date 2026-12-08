import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Clock, Wallet } from "lucide-react";
import { getActiveServices, getServiceBySlug } from "@/features/public/queries";
import { BookingCta } from "@/components/public/booking-cta";
import { DoctorCard } from "@/components/public/catalog-cards";
import { PageIntro, Section } from "@/components/public/section";
import { EmptyState } from "@/components/ui/empty-state";
import { formatRupiah } from "@/lib/format";
import { getI18n } from "@/i18n/server";

export async function generateStaticParams() {
  const services = await getActiveServices();
  return services.length ? services.map((s) => ({ slug: s.slug })) : [{ slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/[lang]/layanan/[slug]">): Promise<Metadata> {
  const service = await getServiceBySlug((await params).slug);
  return service ? { title: service.name, description: service.description ?? undefined } : {};
}

export default async function ServiceDetailPage({ params }: PageProps<"/[lang]/layanan/[slug]">) {
  const [service, { t }] = await Promise.all([getServiceBySlug((await params).slug), getI18n()]);
  if (!service) notFound();
  return (
    <>
      <PageIntro title={service.name} intro={service.description ?? undefined} />
      <div className="mx-auto flex max-w-6xl flex-wrap items-start gap-6 px-4 pt-8">
        <div className="flex items-center gap-2 text-sm"><Clock className="h-5 w-5 text-primary" aria-hidden /> {t.services.duration(service.duration_minutes)}</div>
        <div className="flex items-center gap-2 text-sm"><Wallet className="h-5 w-5 text-primary" aria-hidden /> {t.services.price(formatRupiah(service.price))}</div>
        <BookingCta size="md" serviceSlug={service.slug} className="w-full sm:ml-auto sm:w-auto" />
      </div>
      <Section title={t.services.doctorsHandling}>
        {service.doctors.length ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {service.doctors.map((d) => <DoctorCard key={d.id} doctor={d} />)}
          </div>
        ) : (
          <EmptyState title={t.home.noDoctors} description={t.services.noDoctor} />
        )}
      </Section>
    </>
  );
}
