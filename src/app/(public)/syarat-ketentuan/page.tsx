import { CmsPage, cmsPageMetadata } from "../cms-page";

export const generateMetadata = () => cmsPageMetadata("syarat-ketentuan", "Syarat & Ketentuan");

export default function Page() {
  return <CmsPage slug="syarat-ketentuan" fallbackTitle="Syarat & Ketentuan" intro="Ketentuan penggunaan layanan booking online." />;
}
