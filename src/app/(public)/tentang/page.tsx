import { CmsPage, cmsPageMetadata } from "../cms-page";

export const generateMetadata = () => cmsPageMetadata("tentang", "Tentang Klinik");

export default function Page() {
  return <CmsPage narrow slug="tentang" fallbackTitle="Tentang Klinik" intro="Informasi mengenai klinik kami." />;
}
