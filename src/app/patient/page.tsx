import type { Metadata } from "next";
import { CalendarPlus } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Portal Pasien" };

export default function PatientHomePage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Selamat datang" description="Kelola booking dan profil Anda." />
      <EmptyState icon={CalendarPlus} title="Belum ada booking" description="Booking Anda akan tampil di sini setelah booking online dibuka." />
    </div>
  );
}
