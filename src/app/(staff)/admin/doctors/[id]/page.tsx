import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDoctor, listLinkableDoctorAccounts, listServiceOptions } from "@/features/catalog/admin-queries";
import { setDoctorActive } from "@/features/catalog/actions";
import { idSchema } from "@/features/catalog/schemas";
import { BackLink } from "@/components/admin/back-link";
import { DoctorForm } from "@/components/admin/catalog/doctor-form";
import { ActionButton } from "@/components/forms/confirm-action";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Ubah dokter" };

export default async function EditDoctorPage({ params }: PageProps<"/admin/doctors/[id]">) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const [doctor, services, accounts] = await Promise.all([getDoctor(id), listServiceOptions(), listLinkableDoctorAccounts(id)]);
  if (!doctor) notFound();

  return (
    <div className="space-y-6">
      <BackLink href="/admin/doctors" label="Dokter" />
      <PageHeader
        title={doctor.full_name}
        description={doctor.specialty}
        actions={
          <div className="flex flex-wrap items-start gap-3">
            <Badge tone={doctor.is_active ? "success" : "neutral"} className="mt-2">{doctor.is_active ? "Aktif" : "Nonaktif"}</Badge>
            <Link prefetch={false} href={`/admin/schedules/${doctor.id}`} className={buttonVariants({ variant: "secondary" })}>Atur jadwal</Link>
            <ActionButton
              action={setDoctorActive}
              fields={{ id: doctor.id, isActive: String(!doctor.is_active) }}
              variant={doctor.is_active ? "outline" : "primary"}
              size="md"
              showSuccess
              confirm={doctor.is_active ? { title: "Nonaktifkan dokter?", description: "Dokter tidak lagi tampil di website dan tidak dapat dibooking. Booking yang sudah ada tetap berlaku dan perlu ditindaklanjuti.", confirmLabel: "Nonaktifkan" } : undefined}
            >
              {doctor.is_active ? "Nonaktifkan" : "Aktifkan"}
            </ActionButton>
          </div>
        }
      />
      <DoctorForm
        doctor={{
          ...doctor,
          licenseNumber: doctor.doctor_private?.license_number ?? null,
          serviceIds: doctor.doctor_services.map((s) => s.service_id),
        }}
        services={services}
        accounts={accounts}
      />
    </div>
  );
}
