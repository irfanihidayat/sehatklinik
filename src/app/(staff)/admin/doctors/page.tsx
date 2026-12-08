import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, Plus, UserRound } from "lucide-react";
import { listDoctors } from "@/features/catalog/admin-queries";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { DataView } from "@/components/admin/data-view";
import { bulkActivateDoctors, bulkDeactivateDoctors } from "@/features/admin/bulk-actions";

export const metadata: Metadata = { title: "Dokter" };

export default async function AdminDoctorsPage() {
  const doctors = await listDoctors();
  return (
    <div className="space-y-6">
      <PageHeader title="Dokter" description="Dokter nonaktif tidak tampil di website dan tidak dapat dibooking." actions={<Link prefetch={false} href="/admin/doctors/new" className={buttonVariants()}><Plus className="h-4 w-4" aria-hidden /> Tambah dokter</Link>} />
      {doctors.length === 0 ? (
        <EmptyState icon={UserRound} title="Belum ada dokter" action={<Link prefetch={false} href="/admin/doctors/new" className={buttonVariants()}><Plus className="h-4 w-4" aria-hidden /> Tambah dokter</Link>} />
      ) : (
        <DataView
          storageKey="admin-doctors"
          columns={[
            { key: "name", label: "Nama", className: "font-medium", hideInCard: true },
            { key: "specialty", label: "Spesialisasi" },
            { key: "services", label: "Layanan" },
            { key: "schedule", label: "Jadwal" },
            { key: "account", label: "Akun" },
            { key: "status", label: "Status" },
            { key: "action", label: "Aksi", className: "text-right" },
          ]}
          rows={doctors.map((d) => ({
            id: d.id,
            label: d.full_name,
            title: d.full_name,
            cells: {
              name: d.full_name,
              specialty: d.specialty,
              services: d.serviceCount === 0 ? <Badge tone="warning">Belum ada</Badge> : d.serviceCount,
              schedule: d.scheduleCount === 0 ? <Badge tone="warning">Belum ada</Badge> : <Link prefetch={false} href={`/admin/schedules/${d.id}`} className="text-primary hover:underline">{d.scheduleCount} blok</Link>,
              account: d.profile_id ? <Badge tone="info">Terhubung</Badge> : <span className="text-muted">—</span>,
              status: <Badge tone={d.is_active ? "success" : "neutral"}>{d.is_active ? "Aktif" : "Nonaktif"}</Badge>,
              action: <Link prefetch={false} href={`/admin/doctors/${d.id}`} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"><Pencil className="h-3.5 w-3.5" aria-hidden /> Ubah</Link>,
            },
            csv: { Nama: d.full_name, Spesialisasi: d.specialty ?? "", Layanan: String(d.serviceCount), "Blok jadwal": String(d.scheduleCount), Akun: d.profile_id ? "Terhubung" : "-", Status: d.is_active ? "Aktif" : "Nonaktif" },
          }))}
          bulkActions={[
            { key: "activate", label: "Aktifkan", icon: "power", action: bulkActivateDoctors },
            { key: "deactivate", label: "Nonaktifkan", icon: "power-off", variant: "danger", confirm: "Dokter nonaktif tidak tampil di website dan tidak dapat dibooking.", action: bulkDeactivateDoctors },
          ]}
        />
      )}
    </div>
  );
}
