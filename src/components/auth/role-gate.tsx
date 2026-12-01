import { requireRole } from "@/lib/auth/session";
import type { AppRole } from "@/lib/auth/roles";

/**
 * Gerbang otorisasi server-side. Konten anak hanya dirender setelah role terverifikasi.
 * Harus berada di dalam <Suspense> karena membaca cookie (Cache Components).
 */
export async function RoleGate({
  roles,
  path,
  children,
}: {
  roles: readonly AppRole[];
  path: string;
  children: React.ReactNode;
}) {
  await requireRole(roles, path);
  return <>{children}</>;
}
