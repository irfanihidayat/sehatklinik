import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/page-skeleton";
import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/rules">) {
  return (
    <Suspense fallback={<PageSkeleton title="Aturan" variant="form" />}>
      <RoleGate roles={["ADMIN"]} path="/admin/rules">{children}</RoleGate>
    </Suspense>
  );
}
