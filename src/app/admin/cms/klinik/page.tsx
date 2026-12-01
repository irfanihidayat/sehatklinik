import type { Metadata } from "next";
import { Suspense } from "react";
import { getSettingsForEdit } from "@/features/cms/admin-queries";
import { ClinicSettingsForm } from "@/components/admin/cms/clinic-settings-form";
import { AreaSkeleton } from "@/components/layout/area-skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { BackLink } from "@/components/admin/back-link";

export const metadata: Metadata = { title: "Info klinik · CMS" };

// Data dibaca di komponen anak di balik <Suspense> agar kerangka halaman tampil instan saat navigasi.
async function ClinicSettingsLoader() {
  const { clinic, seo } = await getSettingsForEdit();
  return <ClinicSettingsForm clinic={clinic} seo={seo} />;
}

export default function CmsClinicSettingsPage() {
  return (
    <div className="space-y-6">
      <BackLink href="/admin/cms" label="Website CMS" />
      <PageHeader title="Info klinik & SEO" description="Ditampilkan di halaman kontak, footer, dan metadata situs." />
      <Suspense fallback={<AreaSkeleton />}>
        <ClinicSettingsLoader />
      </Suspense>
    </div>
  );
}
