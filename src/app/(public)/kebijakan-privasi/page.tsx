import { CmsPage, cmsPageMetadata } from "../cms-page";

export const generateMetadata = () => cmsPageMetadata("kebijakan-privasi", "Kebijakan Privasi");

export default function Page() {
  return <CmsPage slug="kebijakan-privasi" fallbackTitle="Kebijakan Privasi" intro="Cara kami mengelola dan melindungi data pribadi Anda." />;
}
