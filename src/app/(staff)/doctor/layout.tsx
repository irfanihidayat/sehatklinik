import type { Metadata } from "next";
import { Suspense } from "react";
import { RoleGate } from "@/components/auth/role-gate";
import { UserMenu } from "@/components/auth/user-menu";
import { AreaSkeleton } from "@/components/layout/area-skeleton";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { doctorNav } from "@/config/site";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Layout({ children }: LayoutProps<"/doctor">) {
  return (
    <DashboardShell
      label="Portal Dokter"
      rootHref="/doctor"
      items={doctorNav}
      userMenu={<Suspense fallback={null}><UserMenu /></Suspense>}
    >
      <Suspense fallback={<AreaSkeleton />}>
        <RoleGate roles={["DOCTOR"]} path="/doctor">{children}</RoleGate>
      </Suspense>
    </DashboardShell>
  );
}
