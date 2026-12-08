import { CmsPage, cmsPageMetadata } from "../cms-page";

export const generateMetadata = () => cmsPageMetadata("syarat-ketentuan", "terms");

export default function Page() {
  return <CmsPage slug="syarat-ketentuan" kind="terms" />;
}
