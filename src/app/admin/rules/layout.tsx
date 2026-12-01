import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/rules">) {
  return <RoleGate roles={["ADMIN"]} path="/admin/rules">{children}</RoleGate>;
}
