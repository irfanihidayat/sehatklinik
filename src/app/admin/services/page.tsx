import type { Metadata } from "next";
import Link from "next/link";
import { Stethoscope } from "lucide-react";
import { listServices } from "@/features/catalog/admin-queries";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatRupiah } from "@/lib/format";

export const metadata: Metadata = { title: "Layanan" };

export default async function AdminServicesPage() {
  const services = await listServices();
  return (
    <div className="space-y-6">
      <PageHeader title="Layanan" description="Layanan nonaktif tidak tampil di website dan tidak dapat dibooking." actions={<Link href="/admin/services/new" className={buttonVariants()}>Layanan baru</Link>} />
      {services.length === 0 ? (
        <EmptyState icon={Stethoscope} title="Belum ada layanan" action={<Link href="/admin/services/new" className={buttonVariants()}>Tambah layanan</Link>} />
      ) : (
        <Table>
          <THead><TR><TH>Nama</TH><TH>Durasi</TH><TH>Tarif</TH><TH>Dokter</TH><TH>Status</TH><TH><span className="sr-only">Aksi</span></TH></TR></THead>
          <TBody>
            {services.map((s) => (
              <TR key={s.id}>
                <TD className="font-medium">{s.name}</TD>
                <TD>{s.duration_minutes} mnt</TD>
                <TD>{formatRupiah(s.price)}</TD>
                <TD>{s.doctorCount === 0 ? <Badge tone="warning">Belum ada</Badge> : s.doctorCount}</TD>
                <TD><Badge tone={s.is_active ? "success" : "neutral"}>{s.is_active ? "Aktif" : "Nonaktif"}</Badge></TD>
                <TD className="text-right"><Link href={`/admin/services/${s.id}`} className="font-semibold text-primary hover:underline">Ubah</Link></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </div>
  );
}
