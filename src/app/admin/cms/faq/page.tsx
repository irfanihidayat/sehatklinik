import type { Metadata } from "next";
import { listFaqs } from "@/features/cms/admin-queries";
import { FaqManager } from "@/components/admin/cms/faq-manager";
import { PageHeader } from "@/components/ui/page-header";
import { BackLink } from "@/components/admin/back-link";

export const metadata: Metadata = { title: "FAQ · CMS" };

export default async function CmsFaqPage() {
  const faqs = await listFaqs();
  return (
    <div className="space-y-6">
      <BackLink href="/admin/cms" label="Website CMS" />
      <PageHeader title="FAQ" description="Hanya FAQ bertanda “Tampilkan di website” yang terlihat publik." />
      <FaqManager faqs={faqs} />
    </div>
  );
}
