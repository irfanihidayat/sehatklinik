import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Portal Dokter" };

export default function DoctorPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Appointment Hari Ini" description="Daftar pasien yang dijadwalkan untuk Anda." />
      <EmptyState icon={CalendarDays} title="Belum ada appointment" description="Data appointment tersedia setelah modul booking aktif." />
    </div>
  );
}
