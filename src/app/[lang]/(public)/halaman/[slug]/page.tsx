import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedPage, getPublishedPageSlugs } from "@/features/public/queries";
import { ContentBlocks } from "@/components/public/content-blocks";
import { PageIntro } from "@/components/public/section";

/** Halaman CMS kustom (non-sistem) di /halaman/<slug>. */
export async function generateStaticParams() {
  const slugs = await getPublishedPageSlugs();
  // Cache Components mensyaratkan minimal satu param; placeholder ditangani notFound().
  return slugs.length ? slugs.map((slug) => ({ slug })) : [{ slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/[lang]/halaman/[slug]">): Promise<Metadata> {
  const page = await getPublishedPage((await params).slug);
  return page ? { title: page.meta_title || page.title, description: page.meta_description ?? undefined } : {};
}

export default async function CustomPage({ params }: PageProps<"/[lang]/halaman/[slug]">) {
  const page = await getPublishedPage((await params).slug);
  if (!page) notFound();
  return (
    <>
      <PageIntro title={page.title} />
      <article className="mx-auto max-w-3xl px-4 py-12">
        <ContentBlocks source={page.content.source} />
      </article>
    </>
  );
}
