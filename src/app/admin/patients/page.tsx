import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Users } from "lucide-react";
import { listPatients, PATIENT_PAGE_SIZE } from "@/features/patients/queries";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

export const metadata: Metadata = { title: "Pasien" };

export default async function PatientsPage({ searchParams }: PageProps<"/admin/patients">) {
  await connection();
  const sp = await searchParams;
  const q = String(sp.q ?? "").slice(0, 80);
  const page = Math.max(1, Number.parseInt(String(sp.hal ?? "1"), 10) || 1);
  const { rows, total } = await listPatients(q, page);
  const pages = Math.max(1, Math.ceil(total / PATIENT_PAGE_SIZE));
  const href = (p: number) => `/admin/patients?${new URLSearchParams({ ...(q ? { q } : {}), hal: String(p) })}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Pasien" description="Data operasional pasien." actions={<Link href="/admin/patients/new" className={buttonVariants()}>Daftarkan pasien</Link>} />
      <form role="search" className="flex max-w-xl items-end gap-2">
        <div className="flex-1 space-y-1.5"><Label htmlFor="q">Cari</Label><Input id="q" name="q" defaultValue={q} placeholder="Nama, no. pasien (P…), atau nomor HP" /></div>
        <button type="submit" className={buttonVariants({ variant: "outline" })}>Cari</button>
      </form>
      {rows.length === 0 ? (
        <EmptyState icon={Users} title="Tidak ada pasien" />
      ) : (
        <Table>
          <THead><TR><TH>No. pasien</TH><TH>Nama</TH><TH>WhatsApp</TH><TH>Akun</TH></TR></THead>
          <TBody>
            {rows.map((p) => (
              <TR key={p.id}>
                <TD><Link href={`/admin/patients/${p.id}`} className="font-mono font-semibold text-primary hover:underline">{p.patient_code}</Link></TD>
                <TD>{p.full_name}<span className="block text-xs text-muted">{p.email}</span></TD>
                <TD className="font-mono text-xs">{p.phone}</TD>
                <TD>{p.profile_id ? <Badge tone="info">Punya akun</Badge> : <Badge>Walk-in</Badge>}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
      <nav aria-label="Halaman" className="flex items-center justify-between text-sm">
        <span className="text-muted">{total} pasien · halaman {page} dari {pages}</span>
        <span className="flex gap-2">
          {page > 1 ? <Link href={href(page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Sebelumnya</Link> : null}
          {page < pages ? <Link href={href(page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Berikutnya</Link> : null}
        </span>
      </nav>
    </div>
  );
}
