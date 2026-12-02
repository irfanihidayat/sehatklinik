import type { Metadata } from "next";
import { Stethoscope } from "lucide-react";
import { getActiveServices } from "@/features/public/queries";
import { ServiceRowCard } from "@/components/public/catalog-cards";
import { NARROW_COLUMN, PageIntro } from "@/components/public/section";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Layanan", description: "Daftar layanan klinik beserta durasi dan tarif." };

export default async function ServicesPage() {
  const services = await getActiveServices();
  return (
    <>
      <PageIntro narrow title="Layanan" intro="Daftar layanan klinik beserta durasi dan tarif." />
      <section className={`${NARROW_COLUMN} py-6`}>
        {services.length ? (
          <div className="space-y-3">
            {services.map((s) => <ServiceRowCard key={s.id} service={s} />)}
          </div>
        ) : (
          <EmptyState icon={Stethoscope} title="Belum ada layanan" description="Layanan akan tampil setelah ditambahkan admin." />
        )}
      </section>
    </>
  );
}
