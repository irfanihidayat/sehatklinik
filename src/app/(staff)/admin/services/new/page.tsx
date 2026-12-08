import type { Metadata } from "next";
import { listDoctorOptions } from "@/features/catalog/admin-queries";
import { BackLink } from "@/components/admin/back-link";
import { ServiceForm } from "@/components/admin/catalog/service-form";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Layanan baru" };

export default async function NewServicePage() {
  const doctors = await listDoctorOptions();
  return (
    <div className="space-y-6">
      <BackLink href="/admin/services" label="Layanan" />
      <PageHeader title="Layanan baru" />
      <ServiceForm doctors={doctors} />
    </div>
  );
}
