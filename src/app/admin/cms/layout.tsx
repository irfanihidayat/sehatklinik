import { RoleGate } from "@/components/auth/role-gate";

/** CMS hanya untuk ADMIN (resepsionis dapat mengakses /admin, tetapi tidak CMS). */
export default function CmsLayout({ children }: LayoutProps<"/admin/cms">) {
  return <RoleGate roles={["ADMIN"]} path="/admin/cms">{children}</RoleGate>;
}
