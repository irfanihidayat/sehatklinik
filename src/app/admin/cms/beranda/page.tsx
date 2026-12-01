import type { Metadata } from "next";
import { getSettingsForEdit } from "@/features/cms/admin-queries";
import { mediaUrl } from "@/features/cms/media";
import { HomeSettingsForm } from "@/components/admin/cms/home-settings-form";
import { PageHeader } from "@/components/ui/page-header";
import { BackLink } from "@/components/admin/back-link";

export const metadata: Metadata = { title: "Beranda · CMS" };

export default async function CmsHomeSettingsPage() {
  const { hero, highlights } = await getSettingsForEdit();
  return (
    <div className="space-y-6">
      <BackLink href="/admin/cms" label="Website CMS" />
      <PageHeader title="Beranda" description="Konten bagian atas halaman utama dan keunggulan klinik." />
      <HomeSettingsForm hero={hero} highlights={highlights} heroImageUrl={mediaUrl(hero.imagePath)} heroMobileImageUrl={mediaUrl(hero.mobileImagePath)} />
    </div>
  );
}
