import type { Metadata } from "next";
import { Suspense } from "react";
import { RoleGate } from "@/components/auth/role-gate";
import { UserMenu } from "@/components/auth/user-menu";
import { AreaSkeleton } from "@/components/layout/area-skeleton";
import { PatientShell } from "@/components/layout/patient-shell";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function PatientLayout({ children }: LayoutProps<"/[lang]/patient">) {
  return (
    <PatientShell userMenu={<Suspense fallback={null}><UserMenu /></Suspense>}>
      <Suspense fallback={<AreaSkeleton />}>
        <RoleGate roles={["PATIENT"]} path="/patient">{children}</RoleGate>
      </Suspense>
    </PatientShell>
  );
}
