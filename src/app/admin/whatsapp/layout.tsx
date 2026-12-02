import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/page-skeleton";
import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/whatsapp">) {
  return (
    <Suspense fallback={<PageSkeleton title="WhatsApp" variant="table" />}>
      <RoleGate roles={["ADMIN"]} path="/admin/whatsapp">{children}</RoleGate>
    </Suspense>
  );
}
