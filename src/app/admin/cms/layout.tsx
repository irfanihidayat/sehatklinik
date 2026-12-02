import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/page-skeleton";
import { RoleGate } from "@/components/auth/role-gate";

/** CMS hanya untuk ADMIN (resepsionis dapat mengakses /admin, tetapi tidak CMS). */
export default function CmsLayout({ children }: LayoutProps<"/admin/cms">) {
  return (
    <Suspense fallback={<PageSkeleton title="Website CMS" variant="grid" />}>
      <RoleGate roles={["ADMIN"]} path="/admin/cms">{children}</RoleGate>
    </Suspense>
  );
}
