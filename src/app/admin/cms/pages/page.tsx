import type { Metadata } from "next";
import Link from "next/link";
import { listPages } from "@/features/cms/admin-queries";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { FilePlus2, Pencil } from "lucide-react";
import { DataView } from "@/components/admin/data-view";
import { bulkDeletePages, bulkPublishPages, bulkUnpublishPages } from "@/features/admin/bulk-actions";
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
        actions={<Link prefetch={false} href="/admin/cms/pages/new" className={buttonVariants()}><FilePlus2 className="h-4 w-4" aria-hidden /> Halaman baru</Link>}
      />
      <DataView
        storageKey="admin-cms-pages"
        columns={[
          { key: "title", label: "Judul", className: "font-medium", hideInCard: true },
          { key: "path", label: "Alamat", className: "text-muted" },
          { key: "status", label: "Status" },
          { key: "updated", label: "Diperbarui", className: "text-muted" },
          { key: "action", label: "Aksi", className: "text-right" },
        ]}
        rows={pages.map((p) => {
          const path = p.is_system ? `/${p.slug}` : `/halaman/${p.slug}`;
          const title = <>{p.title} {p.is_system ? <Badge className="ml-1">Sistem</Badge> : null}</>;
          return {
            id: p.id,
            label: p.title,
            title,
            cells: {
              title,
              path,
              status: <Badge tone={p.status === "PUBLISHED" ? "success" : "neutral"}>{p.status === "PUBLISHED" ? "Terbit" : "Draf"}</Badge>,
              updated: formatDateTime(p.updated_at),
              action: <Link prefetch={false} href={`/admin/cms/pages/${p.id}`} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"><Pencil className="h-3.5 w-3.5" aria-hidden /> Ubah</Link>,
            },
            csv: { Judul: p.title, Alamat: path, Sistem: p.is_system ? "Ya" : "Tidak", Status: p.status === "PUBLISHED" ? "Terbit" : "Draf", Diperbarui: formatDateTime(p.updated_at) },
          };
        })}
        bulkActions={[
          { key: "publish", label: "Terbitkan", icon: "eye", action: bulkPublishPages },
          { key: "unpublish", label: "Jadikan draf", icon: "eye-off", confirm: "Halaman yang dijadikan draf tidak lagi tampil di website.", action: bulkUnpublishPages },
          { key: "delete", label: "Hapus", icon: "trash", variant: "danger", confirm: "Halaman non-sistem yang dipilih akan dihapus permanen. Halaman sistem dilewati.", action: bulkDeletePages },
        ]}
      />
    </div>
  );
}
