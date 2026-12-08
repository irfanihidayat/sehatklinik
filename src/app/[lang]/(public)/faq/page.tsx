import type { Metadata } from "next";
import { HelpCircle } from "lucide-react";
import { getPublishedFaqs } from "@/features/public/queries";
import { FaqList } from "@/components/public/faq-list";
import { PageIntro } from "@/components/public/section";
import { EmptyState } from "@/components/ui/empty-state";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.faq.title, description: t.faq.intro };
}

export default async function FaqPage() {
  const [faqs, { t }] = await Promise.all([getPublishedFaqs(), getI18n()]);
  return (
    <>
      <PageIntro title={t.faq.title} intro={t.faq.intro} />
      <section className="mx-auto max-w-3xl px-4 py-12">
        {faqs.length ? <FaqList items={faqs} /> : <EmptyState icon={HelpCircle} title={t.faq.empty} />}
      </section>
    </>
  );
}
