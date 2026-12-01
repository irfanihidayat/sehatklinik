import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/users">) {
  return <RoleGate roles={["ADMIN"]} path="/admin/users">{children}</RoleGate>;
}
