import type { Metadata } from "next";
import { Stethoscope } from "lucide-react";
import { getActiveServices } from "@/features/public/queries";
import { ServiceRowCard } from "@/components/public/catalog-cards";
import { NARROW_COLUMN, PageIntro } from "@/components/public/section";
import { EmptyState } from "@/components/ui/empty-state";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.services.title, description: t.services.intro };
}

export default async function ServicesPage() {
  const [services, { t }] = await Promise.all([getActiveServices(), getI18n()]);
  return (
    <>
      <PageIntro narrow title={t.services.title} intro={t.services.intro} />
      <section className={`${NARROW_COLUMN} py-6`}>
        {services.length ? (
          <div className="space-y-3">
            {services.map((s) => <ServiceRowCard key={s.id} service={s} />)}
          </div>
        ) : (
          <EmptyState icon={Stethoscope} title={t.home.noServices} description={t.home.noServicesDesc} />
        )}
      </section>
    </>
  );
}
