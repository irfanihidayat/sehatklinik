import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/settings">) {
  return <RoleGate roles={["ADMIN"]} path="/admin/settings">{children}</RoleGate>;
}
