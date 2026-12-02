import type { Metadata } from "next";
import { getPublishedPage } from "@/features/public/queries";
import { ContentBlocks } from "@/components/public/content-blocks";
import { NARROW_COLUMN, PageIntro } from "@/components/public/section";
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
export async function CmsPage({ slug, fallbackTitle, intro, narrow = false }: { slug: string; fallbackTitle: string; intro: string; narrow?: boolean }) {
  const page = await getPublishedPage(slug);
  if (!page || !page.content.source.trim()) return <ContentPending title={page?.title ?? fallbackTitle} intro={intro} />;
  return (
    <>
      <PageIntro title={page.title} narrow={narrow} />
      <article className={narrow ? `${NARROW_COLUMN} py-6 text-[15px]` : "mx-auto max-w-3xl px-4 py-12"}>
        <ContentBlocks source={page.content.source} />
        <p className={narrow ? "mt-6 border-t border-border pt-3 text-xs text-muted" : "mt-10 border-t border-border pt-4 text-xs text-muted"}>
          Terakhir diperbarui: {formatDateTime(page.updated_at)} WIB
        </p>
      </article>
    </>
  );
}
