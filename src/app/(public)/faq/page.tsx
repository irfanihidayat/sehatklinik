import type { Metadata } from "next";
import { HelpCircle } from "lucide-react";
import { getPublishedFaqs } from "@/features/public/queries";
import { FaqList } from "@/components/public/faq-list";
import { PageIntro } from "@/components/public/section";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "FAQ", description: "Pertanyaan yang sering diajukan." };

export default async function FaqPage() {
  const faqs = await getPublishedFaqs();
  return (
    <>
      <PageIntro title="FAQ" intro="Pertanyaan yang sering diajukan." />
      <section className="mx-auto max-w-3xl px-4 py-12">
        {faqs.length ? <FaqList items={faqs} /> : <EmptyState icon={HelpCircle} title="Belum ada FAQ" />}
      </section>
    </>
  );
}
