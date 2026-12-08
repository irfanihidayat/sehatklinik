import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPage } from "@/features/cms/admin-queries";
import { uuidSchema } from "@/features/cms/schemas";
import { PageEditor } from "@/components/admin/cms/page-editor";
import { PageStatusActions } from "@/components/admin/cms/page-status-actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { BackLink } from "@/components/admin/back-link";

export const metadata: Metadata = { title: "Ubah halaman · CMS" };

export default async function EditCmsPage({ params }: PageProps<"/admin/cms/pages/[id]">) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const page = await getPage(id);
  if (!page) notFound();
  const publicPath = page.is_system ? `/${page.slug}` : `/halaman/${page.slug}`;

  return (
    <div className="space-y-6">
      <BackLink href="/admin/cms/pages" label="Halaman" />
      <PageHeader title={page.title} description={publicPath} />
      <Card>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <Badge tone={page.status === "PUBLISHED" ? "success" : "neutral"}>{page.status === "PUBLISHED" ? "Terbit" : "Draf"}</Badge>
            <p className="text-sm text-muted">
              {page.status === "PUBLISHED" ? (
                <>Tampil di <Link prefetch={false} href={publicPath} className="text-primary hover:underline" target="_blank">{publicPath}</Link>. Perubahan yang disimpan langsung tampil.</>
              ) : (
                "Belum tampil di website. Simpan konten lalu publikasikan."
              )}
            </p>
          </div>
          <PageStatusActions id={page.id} status={page.status} isSystem={page.is_system} title={page.title} />
        </CardContent>
      </Card>
      <PageEditor
        page={{
          id: page.id,
          title: page.title,
          slug: page.slug,
          source: page.content.source,
          metaTitle: page.meta_title ?? "",
          metaDescription: page.meta_description ?? "",
          isSystem: page.is_system,
          titleEn: page.title_en ?? "",
          sourceEn: page.contentEn.source,
          metaTitleEn: page.meta_title_en ?? "",
          metaDescriptionEn: page.meta_description_en ?? "",
        }}
      />
    </div>
  );
}
