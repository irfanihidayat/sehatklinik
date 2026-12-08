import type { Metadata } from "next";
import { listLinkableDoctorAccounts, listServiceOptions } from "@/features/catalog/admin-queries";
import { BackLink } from "@/components/admin/back-link";
import { DoctorForm } from "@/components/admin/catalog/doctor-form";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Tambah dokter" };

export default async function NewDoctorPage() {
  const [services, accounts] = await Promise.all([listServiceOptions(), listLinkableDoctorAccounts()]);
  return (
    <div className="space-y-6">
      <BackLink href="/admin/doctors" label="Dokter" />
      <PageHeader title="Tambah dokter" description="Setelah disimpan, atur jadwal praktik dokter." />
      <DoctorForm services={services} accounts={accounts} />
    </div>
  );
}
