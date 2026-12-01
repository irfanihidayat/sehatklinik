import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/audit-logs">) {
  return <RoleGate roles={["ADMIN"]} path="/admin/audit-logs">{children}</RoleGate>;
}
