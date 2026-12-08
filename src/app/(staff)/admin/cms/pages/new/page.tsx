import type { Metadata } from "next";
import { PageEditor } from "@/components/admin/cms/page-editor";
import { PageHeader } from "@/components/ui/page-header";
import { BackLink } from "@/components/admin/back-link";

export const metadata: Metadata = { title: "Halaman baru · CMS" };

export default function NewCmsPage() {
  return (
    <div className="space-y-6">
      <BackLink href="/admin/cms/pages" label="Halaman" />
      <PageHeader title="Halaman baru" description="Halaman baru tersimpan sebagai draf sampai dipublikasikan." />
      <PageEditor />
    </div>
  );
}
