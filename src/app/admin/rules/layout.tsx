import { Suspense } from "react";
import { AreaSkeleton } from "@/components/layout/area-skeleton";
import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/rules">) {
  return (
    <Suspense fallback={<AreaSkeleton />}>
      <RoleGate roles={["ADMIN"]} path="/admin/rules">{children}</RoleGate>
    </Suspense>
  );
}
