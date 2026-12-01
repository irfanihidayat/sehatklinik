import type { Metadata } from "next";
import Link from "next/link";
import { UserRound } from "lucide-react";
import { listDoctors } from "@/features/catalog/admin-queries";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

export const metadata: Metadata = { title: "Dokter" };

export default async function AdminDoctorsPage() {
  const doctors = await listDoctors();
  return (
    <div className="space-y-6">
      <PageHeader title="Dokter" description="Dokter nonaktif tidak tampil di website dan tidak dapat dibooking." actions={<Link href="/admin/doctors/new" className={buttonVariants()}>Tambah dokter</Link>} />
      {doctors.length === 0 ? (
        <EmptyState icon={UserRound} title="Belum ada dokter" action={<Link href="/admin/doctors/new" className={buttonVariants()}>Tambah dokter</Link>} />
      ) : (
        <Table>
          <THead><TR><TH>Nama</TH><TH>Spesialisasi</TH><TH>Layanan</TH><TH>Jadwal</TH><TH>Akun</TH><TH>Status</TH><TH><span className="sr-only">Aksi</span></TH></TR></THead>
          <TBody>
            {doctors.map((d) => (
              <TR key={d.id}>
                <TD className="font-medium">{d.full_name}</TD>
                <TD>{d.specialty}</TD>
                <TD>{d.serviceCount === 0 ? <Badge tone="warning">Belum ada</Badge> : d.serviceCount}</TD>
                <TD>{d.scheduleCount === 0 ? <Badge tone="warning">Belum ada</Badge> : <Link href={`/admin/schedules/${d.id}`} className="text-primary hover:underline">{d.scheduleCount} blok</Link>}</TD>
                <TD>{d.profile_id ? <Badge tone="info">Terhubung</Badge> : <span className="text-muted">—</span>}</TD>
                <TD><Badge tone={d.is_active ? "success" : "neutral"}>{d.is_active ? "Aktif" : "Nonaktif"}</Badge></TD>
                <TD className="text-right"><Link href={`/admin/doctors/${d.id}`} className="font-semibold text-primary hover:underline">Ubah</Link></TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </div>
  );
}
