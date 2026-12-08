import type { Metadata } from "next";
import { Suspense } from "react";
import { RoleGate } from "@/components/auth/role-gate";
import { UserMenu } from "@/components/auth/user-menu";
import { AreaSkeleton } from "@/components/layout/area-skeleton";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { adminNav } from "@/config/site";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: LayoutProps<"/admin">) {
  return (
    <DashboardShell
      label="Panel Admin"
      rootHref="/admin"
      items={adminNav}
      userMenu={<Suspense fallback={null}><UserMenu /></Suspense>}
    >
      <Suspense fallback={<AreaSkeleton />}>
        <RoleGate roles={["ADMIN", "RECEPTIONIST"]} path="/admin">{children}</RoleGate>
      </Suspense>
    </DashboardShell>
  );
}
