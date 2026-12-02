import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/page-skeleton";
import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/services">) {
  return (
    <Suspense fallback={<PageSkeleton title="Layanan" variant="table" />}>
      <RoleGate roles={["ADMIN"]} path="/admin/services">{children}</RoleGate>
    </Suspense>
  );
}
