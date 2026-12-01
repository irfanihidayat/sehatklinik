import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getActiveDoctors, getDoctorById } from "@/features/public/queries";
import { BookingCta } from "@/components/public/booking-cta";
import { ServiceCard } from "@/components/public/catalog-cards";
import { DoctorAvatar } from "@/components/public/doctor-avatar";
import { Section } from "@/components/public/section";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { DAY_NAMES, formatTime } from "@/lib/format";

export async function generateStaticParams() {
  const doctors = await getActiveDoctors();
  return doctors.length ? doctors.map((d) => ({ id: d.id })) : [{ id: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/dokter/[id]">): Promise<Metadata> {
  const doctor = await getDoctorById((await params).id);
  return doctor ? { title: doctor.full_name, description: `${doctor.full_name} — ${doctor.specialty}` } : {};
}

export default async function DoctorDetailPage({ params }: PageProps<"/dokter/[id]">) {
  const doctor = await getDoctorById((await params).id);
  if (!doctor) notFound();
  return (
    <>
      <div className="bg-gradient-to-b from-mint to-background">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-[240px_1fr]">
          <DoctorAvatar name={doctor.full_name} photoPath={doctor.photo_path} className="aspect-square w-48 md:w-full" sizes="240px" />
          <div className="space-y-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">{doctor.full_name}</h1>
              <p className="text-lg text-primary-deep">{doctor.specialty}</p>
            </div>
            {doctor.bio ? <p className="max-w-2xl whitespace-pre-line text-muted">{doctor.bio}</p> : null}
            <BookingCta size="md" />
          </div>
        </div>
      </div>

      <Section title="Jadwal praktik" intro="Waktu dalam WIB (Asia/Jakarta). Jadwal dapat berubah pada hari libur.">
        {doctor.schedules.length ? (
          <Card>
            <CardContent>
              <dl className="divide-y divide-border">
                {doctor.schedules.map((s, i) => (
                  <div key={i} className="flex justify-between py-2 text-sm">
                    <dt className="font-medium">{DAY_NAMES[s.day_of_week]}</dt>
                    <dd className="text-muted">{formatTime(s.start_time)}–{formatTime(s.end_time)}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        ) : (
          <EmptyState title="Jadwal belum tersedia" />
        )}
      </Section>

      <Section title="Layanan yang ditangani">
        {doctor.services.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {doctor.services.map((s) => <ServiceCard key={s.id} service={s} />)}
          </div>
        ) : (
          <EmptyState title="Belum ada layanan" />
        )}
      </Section>
    </>
  );
}
