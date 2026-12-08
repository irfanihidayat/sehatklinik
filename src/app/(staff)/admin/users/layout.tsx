import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/page-skeleton";
import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/users">) {
  return (
    <Suspense fallback={<PageSkeleton title="Pengguna & role" variant="table" />}>
      <RoleGate roles={["ADMIN"]} path="/admin/users">{children}</RoleGate>
    </Suspense>
  );
}
