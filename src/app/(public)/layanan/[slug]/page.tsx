import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Clock, Wallet } from "lucide-react";
import { getActiveServices, getServiceBySlug } from "@/features/public/queries";
import { BookingCta } from "@/components/public/booking-cta";
import { DoctorCard } from "@/components/public/catalog-cards";
import { PageIntro, Section } from "@/components/public/section";
import { EmptyState } from "@/components/ui/empty-state";
import { formatRupiah } from "@/lib/format";

export async function generateStaticParams() {
  const services = await getActiveServices();
  return services.length ? services.map((s) => ({ slug: s.slug })) : [{ slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/layanan/[slug]">): Promise<Metadata> {
  const service = await getServiceBySlug((await params).slug);
  return service ? { title: service.name, description: service.description ?? undefined } : {};
}

export default async function ServiceDetailPage({ params }: PageProps<"/layanan/[slug]">) {
  const service = await getServiceBySlug((await params).slug);
  if (!service) notFound();
  return (
    <>
      <PageIntro title={service.name} intro={service.description ?? undefined} />
      <div className="mx-auto flex max-w-6xl flex-wrap items-start gap-6 px-4 pt-8">
        <div className="flex items-center gap-2 text-sm"><Clock className="h-5 w-5 text-primary" aria-hidden /> Durasi {service.duration_minutes} menit</div>
        <div className="flex items-center gap-2 text-sm"><Wallet className="h-5 w-5 text-primary" aria-hidden /> Tarif {formatRupiah(service.price)}</div>
        <BookingCta size="md" serviceSlug={service.slug} className="w-full sm:ml-auto sm:w-auto" />
      </div>
      <Section title="Dokter yang menangani">
        {service.doctors.length ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {service.doctors.map((d) => <DoctorCard key={d.id} doctor={d} />)}
          </div>
        ) : (
          <EmptyState title="Belum ada dokter" description="Belum ada dokter aktif untuk layanan ini." />
        )}
      </Section>
    </>
  );
}
