import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/whatsapp">) {
  return <RoleGate roles={["ADMIN"]} path="/admin/whatsapp">{children}</RoleGate>;
}
