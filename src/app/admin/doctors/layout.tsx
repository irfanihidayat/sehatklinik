import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/doctors">) {
  return <RoleGate roles={["ADMIN"]} path="/admin/doctors">{children}</RoleGate>;
}
