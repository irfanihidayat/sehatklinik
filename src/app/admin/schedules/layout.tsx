import { RoleGate } from "@/components/auth/role-gate";

export default function Layout({ children }: LayoutProps<"/admin/schedules">) {
  return <RoleGate roles={["ADMIN"]} path="/admin/schedules">{children}</RoleGate>;
}
