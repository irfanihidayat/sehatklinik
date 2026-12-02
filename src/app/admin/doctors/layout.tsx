import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/page-skeleton";
import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/doctors">) {
  return (
    <Suspense fallback={<PageSkeleton title="Dokter" variant="table" />}>
      <RoleGate roles={["ADMIN"]} path="/admin/doctors">{children}</RoleGate>
    </Suspense>
  );
}
