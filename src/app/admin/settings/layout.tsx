import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/page-skeleton";
import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/settings">) {
  return (
    <Suspense fallback={<PageSkeleton title="Pengaturan" variant="form" />}>
      <RoleGate roles={["ADMIN"]} path="/admin/settings">{children}</RoleGate>
    </Suspense>
  );
}
