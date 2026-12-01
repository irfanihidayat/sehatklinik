import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getService, listDoctorOptions } from "@/features/catalog/admin-queries";
import { setServiceActive } from "@/features/catalog/actions";
import { idSchema } from "@/features/catalog/schemas";
import { BackLink } from "@/components/admin/back-link";
import { ServiceForm } from "@/components/admin/catalog/service-form";
import { ActionButton } from "@/components/forms/confirm-action";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Ubah layanan" };

export default async function EditServicePage({ params }: PageProps<"/admin/services/[id]">) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const [service, doctors] = await Promise.all([getService(id), listDoctorOptions()]);
  if (!service) notFound();

  return (
    <div className="space-y-6">
      <BackLink href="/admin/services" label="Layanan" />
      <PageHeader
        title={service.name}
        description={`/layanan/${service.slug}`}
        actions={
          <div className="flex items-start gap-3">
            <Badge tone={service.is_active ? "success" : "neutral"} className="mt-2">{service.is_active ? "Aktif" : "Nonaktif"}</Badge>
            <ActionButton
              action={setServiceActive}
              fields={{ id: service.id, isActive: String(!service.is_active) }}
              variant={service.is_active ? "outline" : "primary"}
              size="md"
              showSuccess
              confirm={service.is_active ? { title: "Nonaktifkan layanan?", description: "Layanan tidak lagi tampil di website dan tidak dapat dibooking. Booking yang sudah ada tetap berlaku.", confirmLabel: "Nonaktifkan" } : undefined}
            >
              {service.is_active ? "Nonaktifkan" : "Aktifkan"}
            </ActionButton>
          </div>
        }
      />
      <ServiceForm
        service={{ ...service, doctorIds: service.doctor_services.map((d) => d.doctor_id) }}
        doctors={doctors}
      />
    </div>
  );
}
