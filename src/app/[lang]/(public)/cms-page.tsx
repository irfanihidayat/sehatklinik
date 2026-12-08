import type { Metadata } from "next";
import { getPublishedPage } from "@/features/public/queries";
import { ContentBlocks } from "@/components/public/content-blocks";
import { NARROW_COLUMN, PageIntro } from "@/components/public/section";
import { formatDateTime } from "@/lib/format";
import { ContentPending } from "./content-pending";
import { getI18n } from "@/i18n/server";

/** Kunci kamus untuk judul/intro cadangan halaman sistem. */
export type CmsKind = "about" | "terms" | "privacy";

export async function cmsPageMetadata(slug: string, kind: CmsKind): Promise<Metadata> {
  const [page, { t }] = await Promise.all([getPublishedPage(slug), getI18n()]);
  return {
    title: page?.meta_title || page?.title || t[kind].title,
    description: page?.meta_description ?? undefined,
  };
}

/** Halaman informasi dari CMS. Bila belum dipublikasikan, tampilkan placeholder jujur. */
export async function CmsPage({ slug, kind, narrow = false }: { slug: string; kind: CmsKind; narrow?: boolean }) {
  const [page, { locale, t }] = await Promise.all([getPublishedPage(slug), getI18n()]);
  if (!page || !page.content.source.trim()) return <ContentPending title={page?.title ?? t[kind].title} intro={t[kind].intro} />;
  return (
    <>
      <PageIntro title={page.title} narrow={narrow} />
      <article className={narrow ? `${NARROW_COLUMN} py-6 text-[15px]` : "mx-auto max-w-3xl px-4 py-12"}>
        <ContentBlocks source={page.content.source} />
        <p className={narrow ? "mt-6 border-t border-border pt-3 text-xs text-muted" : "mt-10 border-t border-border pt-4 text-xs text-muted"}>
          {t.common.lastUpdated}: {formatDateTime(page.updated_at, locale)} WIB
        </p>
      </article>
    </>
  );
}
