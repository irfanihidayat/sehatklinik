import type { Metadata } from "next";
import { Stethoscope } from "lucide-react";
import { getActiveServices } from "@/features/public/queries";
import { ServiceCard } from "@/components/public/catalog-cards";
import { PageIntro } from "@/components/public/section";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Layanan", description: "Daftar layanan klinik beserta durasi dan tarif." };

export default async function ServicesPage() {
  const services = await getActiveServices();
  return (
    <>
      <PageIntro title="Layanan" intro="Daftar layanan klinik beserta durasi dan tarif." />
      <section className="mx-auto max-w-6xl px-4 py-12">
        {services.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((s) => <ServiceCard key={s.id} service={s} />)}
          </div>
        ) : (
          <EmptyState icon={Stethoscope} title="Belum ada layanan" description="Layanan akan tampil setelah ditambahkan admin." />
        )}
      </section>
    </>
  );
}
