import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/page-skeleton";
import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/schedules">) {
  return (
    <Suspense fallback={<PageSkeleton title="Jadwal dokter" variant="table" />}>
      <RoleGate roles={["ADMIN"]} path="/admin/schedules">{children}</RoleGate>
    </Suspense>
  );
}
