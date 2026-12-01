import type { Metadata } from "next";
import Link from "next/link";
import { listPages } from "@/features/cms/admin-queries";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import { BackLink } from "@/components/admin/back-link";

export const metadata: Metadata = { title: "Halaman · CMS" };

export default async function CmsPagesPage() {
  const pages = await listPages();
  return (
    <div className="space-y-6">
      <BackLink href="/admin/cms" label="Website CMS" />
      <PageHeader
        title="Halaman"
        description="Halaman sistem tidak dapat dihapus; halaman lain tampil di /halaman/<slug>."
        actions={<Link href="/admin/cms/pages/new" className={buttonVariants()}>Halaman baru</Link>}
      />
      <Table>
        <THead>
          <TR><TH>Judul</TH><TH>Alamat</TH><TH>Status</TH><TH>Diperbarui</TH><TH><span className="sr-only">Aksi</span></TH></TR>
        </THead>
        <TBody>
          {pages.map((p) => (
            <TR key={p.id}>
              <TD className="font-medium">
                {p.title} {p.is_system ? <Badge className="ml-1">Sistem</Badge> : null}
              </TD>
              <TD className="text-muted">{p.is_system ? `/${p.slug}` : `/halaman/${p.slug}`}</TD>
              <TD><Badge tone={p.status === "PUBLISHED" ? "success" : "neutral"}>{p.status === "PUBLISHED" ? "Terbit" : "Draf"}</Badge></TD>
              <TD className="text-muted">{formatDateTime(p.updated_at)}</TD>
              <TD className="text-right"><Link href={`/admin/cms/pages/${p.id}`} className="font-semibold text-primary hover:underline">Ubah</Link></TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </div>
  );
}
