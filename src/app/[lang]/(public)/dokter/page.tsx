import type { Metadata } from "next";
import { UserRound } from "lucide-react";
import { getActiveDoctors } from "@/features/public/queries";
import { DoctorCard } from "@/components/public/catalog-cards";
import { PageIntro } from "@/components/public/section";
import { EmptyState } from "@/components/ui/empty-state";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.doctors.title, description: t.doctors.intro };
}

export default async function DoctorsPage() {
  const [doctors, { t }] = await Promise.all([getActiveDoctors(), getI18n()]);
  return (
    <>
      <PageIntro title={t.doctors.title} intro={t.doctors.intro} />
      <section className="mx-auto max-w-6xl px-4 py-12">
        {doctors.length ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {doctors.map((d) => <DoctorCard key={d.id} doctor={d} />)}
          </div>
        ) : (
          <EmptyState icon={UserRound} title={t.home.noDoctors} description={t.home.noDoctorsDesc} />
        )}
      </section>
    </>
  );
}
