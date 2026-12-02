import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronLeft, ChevronRight, Search, UserPlus, Users } from "lucide-react";
import { listPatients, PATIENT_PAGE_SIZE } from "@/features/patients/queries";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { DataView } from "@/components/admin/data-view";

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
      <PageHeader title="Pasien" description="Data operasional pasien." actions={<Link prefetch={false} href="/admin/patients/new" className={buttonVariants()}><UserPlus className="h-4 w-4" aria-hidden /> Daftarkan pasien</Link>} />
      <form role="search" className="flex max-w-xl items-end gap-2">
        <div className="flex-1 space-y-1.5"><Label htmlFor="q">Cari</Label><Input id="q" name="q" defaultValue={q} placeholder="Nama, no. pasien (P…), atau nomor HP" /></div>
        <button type="submit" className={buttonVariants({ variant: "outline" })}><Search className="h-4 w-4" aria-hidden /> Cari</button>
      </form>
      {rows.length === 0 ? (
        <EmptyState icon={Users} title="Tidak ada pasien" />
      ) : (
        <DataView
          storageKey="admin-patients"
          columns={[
            { key: "code", label: "No. pasien", hideInCard: true },
            { key: "name", label: "Nama" },
            { key: "phone", label: "WhatsApp", className: "font-mono text-xs" },
            { key: "account", label: "Akun" },
          ]}
          rows={rows.map((p) => {
            const code = <Link prefetch={false} href={`/admin/patients/${p.id}`} className="font-mono font-semibold text-primary hover:underline">{p.patient_code}</Link>;
            return {
              id: p.id,
              label: `${p.patient_code} ${p.full_name}`,
              title: code,
              cells: {
                code,
                name: <>{p.full_name}<span className="block text-xs text-muted">{p.email}</span></>,
                phone: p.phone,
                account: p.profile_id ? <Badge tone="info">Punya akun</Badge> : <Badge>Walk-in</Badge>,
              },
              csv: { "No. pasien": p.patient_code, Nama: p.full_name, Email: p.email ?? "", WhatsApp: p.phone ?? "", Akun: p.profile_id ? "Punya akun" : "Walk-in" },
            };
          })}
        />
      )}
      <nav aria-label="Halaman" className="flex items-center justify-between text-sm">
        <span className="text-muted">{total} pasien · halaman {page} dari {pages}</span>
        <span className="flex gap-2">
          {page > 1 ? <Link prefetch={false} href={href(page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}><ChevronLeft className="h-4 w-4" aria-hidden /> Sebelumnya</Link> : null}
          {page < pages ? <Link prefetch={false} href={href(page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Berikutnya <ChevronRight className="h-4 w-4" aria-hidden /></Link> : null}
        </span>
      </nav>
    </div>
  );
}
