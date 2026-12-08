import { CmsPage, cmsPageMetadata } from "../cms-page";

export const generateMetadata = () => cmsPageMetadata("kebijakan-privasi", "privacy");

export default function Page() {
  return <CmsPage slug="kebijakan-privasi" kind="privacy" />;
}
