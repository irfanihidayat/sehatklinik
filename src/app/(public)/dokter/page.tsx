import type { Metadata } from "next";
import { UserRound } from "lucide-react";
import { getActiveDoctors } from "@/features/public/queries";
import { DoctorCard } from "@/components/public/catalog-cards";
import { PageIntro } from "@/components/public/section";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Dokter", description: "Profil dokter, spesialisasi, dan jadwal praktik." };

export default async function DoctorsPage() {
  const doctors = await getActiveDoctors();
  return (
    <>
      <PageIntro title="Dokter" intro="Profil dokter, spesialisasi, dan jadwal praktik." />
      <section className="mx-auto max-w-6xl px-4 py-12">
        {doctors.length ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {doctors.map((d) => <DoctorCard key={d.id} doctor={d} />)}
          </div>
        ) : (
          <EmptyState icon={UserRound} title="Belum ada dokter" description="Profil dokter akan tampil setelah ditambahkan admin." />
        )}
      </section>
    </>
  );
}
