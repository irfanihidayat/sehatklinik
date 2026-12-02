import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, Plus, Stethoscope } from "lucide-react";
import { listServices } from "@/features/catalog/admin-queries";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { DataView } from "@/components/admin/data-view";
import { bulkActivateServices, bulkDeactivateServices } from "@/features/admin/bulk-actions";
import { formatRupiah } from "@/lib/format";

export const metadata: Metadata = { title: "Layanan" };

export default async function AdminServicesPage() {
  const services = await listServices();
  return (
    <div className="space-y-6">
      <PageHeader title="Layanan" description="Layanan nonaktif tidak tampil di website dan tidak dapat dibooking." actions={<Link prefetch={false} href="/admin/services/new" className={buttonVariants()}><Plus className="h-4 w-4" aria-hidden /> Layanan baru</Link>} />
      {services.length === 0 ? (
        <EmptyState icon={Stethoscope} title="Belum ada layanan" action={<Link prefetch={false} href="/admin/services/new" className={buttonVariants()}><Plus className="h-4 w-4" aria-hidden /> Tambah layanan</Link>} />
      ) : (
        <DataView
          storageKey="admin-services"
          columns={[
            { key: "name", label: "Nama", className: "font-medium", hideInCard: true },
            { key: "duration", label: "Durasi" },
            { key: "price", label: "Tarif" },
            { key: "doctors", label: "Dokter" },
            { key: "status", label: "Status" },
            { key: "action", label: "Aksi", className: "text-right" },
          ]}
          rows={services.map((s) => ({
            id: s.id,
            label: s.name,
            title: s.name,
            cells: {
              name: s.name,
              duration: `${s.duration_minutes} mnt`,
              price: formatRupiah(s.price),
              doctors: s.doctorCount === 0 ? <Badge tone="warning">Belum ada</Badge> : s.doctorCount,
              status: <Badge tone={s.is_active ? "success" : "neutral"}>{s.is_active ? "Aktif" : "Nonaktif"}</Badge>,
              action: <Link prefetch={false} href={`/admin/services/${s.id}`} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"><Pencil className="h-3.5 w-3.5" aria-hidden /> Ubah</Link>,
            },
            csv: { Nama: s.name, "Durasi (menit)": String(s.duration_minutes), Tarif: String(s.price), Dokter: String(s.doctorCount), Status: s.is_active ? "Aktif" : "Nonaktif" },
          }))}
          bulkActions={[
            { key: "activate", label: "Aktifkan", icon: "power", action: bulkActivateServices },
            { key: "deactivate", label: "Nonaktifkan", icon: "power-off", variant: "danger", confirm: "Layanan nonaktif tidak tampil di website dan tidak dapat dibooking.", action: bulkDeactivateServices },
          ]}
        />
      )}
    </div>
  );
}
