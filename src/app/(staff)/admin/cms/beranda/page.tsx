import type { Metadata } from "next";
import { Suspense } from "react";
import { getSettingsForEdit } from "@/features/cms/admin-queries";
import { mediaUrl } from "@/features/cms/media";
import { HomeSettingsForm } from "@/components/admin/cms/home-settings-form";
import { AreaSkeleton } from "@/components/layout/area-skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { BackLink } from "@/components/admin/back-link";

export const metadata: Metadata = { title: "Beranda · CMS" };

// Data dibaca di komponen anak di balik <Suspense> agar kerangka halaman tampil instan saat navigasi.
async function HomeSettingsLoader() {
  const { hero, highlights } = await getSettingsForEdit();
  return (
    <HomeSettingsForm hero={hero} highlights={highlights} heroImageUrl={mediaUrl(hero.imagePath)} heroMobileImageUrl={mediaUrl(hero.mobileImagePath)} />
  );
}

export default function CmsHomeSettingsPage() {
  return (
    <div className="space-y-6">
      <BackLink href="/admin/cms" label="Website CMS" />
      <PageHeader title="Beranda" description="Konten bagian atas halaman utama dan keunggulan klinik." />
      <Suspense fallback={<AreaSkeleton />}>
        <HomeSettingsLoader />
      </Suspense>
    </div>
  );
}
