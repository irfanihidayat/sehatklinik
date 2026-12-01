import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/services">) {
  return <RoleGate roles={["ADMIN"]} path="/admin/services">{children}</RoleGate>;
}
