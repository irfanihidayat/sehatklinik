import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getPatient } from "@/features/patients/queries";
import { idSchema } from "@/features/catalog/schemas";
import { BackLink } from "@/components/admin/back-link";
import { PatientForm } from "@/components/admin/patients/patient-form";
import { BookingList } from "@/components/booking/booking-list";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Detail pasien" };

export default async function PatientDetailPage({ params }: PageProps<"/admin/patients/[id]">) {
  await connection();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const patient = await getPatient(id);
  if (!patient) notFound();
  return (
    <div className="space-y-6">
      <BackLink href="/admin/patients" label="Pasien" />
      <PageHeader title={patient.full_name} description={`${patient.patient_code}${patient.profile_id ? " · punya akun" : " · walk-in"}`} />
      <PatientForm patient={patient} />
      <section className="space-y-3">
        <h2 className="font-semibold">Riwayat booking</h2>
        {patient.bookings.length ? (
          <BookingList rows={patient.bookings.map((b) => ({ ...b, person: b.doctors?.full_name }))} hrefBase="/admin/bookings" now={new Date()} />
        ) : (
          <EmptyState title="Belum ada booking" />
        )}
      </section>
    </div>
  );
}
