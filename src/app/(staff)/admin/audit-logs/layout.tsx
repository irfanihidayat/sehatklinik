import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/page-skeleton";
import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/audit-logs">) {
  return (
    <Suspense fallback={<PageSkeleton title="Audit log" variant="table" />}>
      <RoleGate roles={["ADMIN"]} path="/admin/audit-logs">{children}</RoleGate>
    </Suspense>
  );
}
