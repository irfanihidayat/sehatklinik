import type { Metadata } from "next";
import { getPublishedPage } from "@/features/public/queries";
import { ContentBlocks } from "@/components/public/content-blocks";
import { PageIntro } from "@/components/public/section";
import { formatDateTime } from "@/lib/format";
import { ContentPending } from "./content-pending";

export async function cmsPageMetadata(slug: string, fallbackTitle: string): Promise<Metadata> {
  const page = await getPublishedPage(slug);
  return {
    title: page?.meta_title || page?.title || fallbackTitle,
    description: page?.meta_description ?? undefined,
  };
}

/** Halaman informasi dari CMS. Bila belum dipublikasikan, tampilkan placeholder jujur. */
export async function CmsPage({ slug, fallbackTitle, intro }: { slug: string; fallbackTitle: string; intro: string }) {
  const page = await getPublishedPage(slug);
  if (!page || !page.content.source.trim()) return <ContentPending title={page?.title ?? fallbackTitle} intro={intro} />;
  return (
    <>
      <PageIntro title={page.title} />
      <article className="mx-auto max-w-3xl px-4 py-12">
        <ContentBlocks source={page.content.source} />
        <p className="mt-10 border-t border-border pt-4 text-xs text-muted">
          Terakhir diperbarui: {formatDateTime(page.updated_at)} WIB
        </p>
      </article>
    </>
  );
}
