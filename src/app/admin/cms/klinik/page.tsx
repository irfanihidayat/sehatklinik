import type { Metadata } from "next";
import { getSettingsForEdit } from "@/features/cms/admin-queries";
import { ClinicSettingsForm } from "@/components/admin/cms/clinic-settings-form";
import { PageHeader } from "@/components/ui/page-header";
import { BackLink } from "@/components/admin/back-link";

export const metadata: Metadata = { title: "Info klinik · CMS" };

export default async function CmsClinicSettingsPage() {
  const { clinic, seo } = await getSettingsForEdit();
  return (
    <div className="space-y-6">
      <BackLink href="/admin/cms" label="Website CMS" />
      <PageHeader title="Info klinik & SEO" description="Ditampilkan di halaman kontak, footer, dan metadata situs." />
      <ClinicSettingsForm clinic={clinic} seo={seo} />
    </div>
  );
}
