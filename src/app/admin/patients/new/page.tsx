import type { Metadata } from "next";
import { BackLink } from "@/components/admin/back-link";
import { PatientForm } from "@/components/admin/patients/patient-form";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Daftarkan pasien" };

export default function NewPatientPage() {
  return (
    <div className="space-y-6">
      <BackLink href="/admin/patients" label="Pasien" />
      <PageHeader title="Daftarkan pasien" description="Untuk pasien yang datang langsung (walk-in) tanpa akun." />
      <PatientForm />
    </div>
  );
}
