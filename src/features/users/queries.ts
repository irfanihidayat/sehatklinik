import "server-only";
import { requireRole } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";

export const USER_PAGE_SIZE = 50;

/** Daftar akun (email dari Auth + role/status dari profiles). Hanya ADMIN; memakai service role setelah cek role. */
export async function listUsers(page: number, role?: string) {
  const me = await requireRole(["ADMIN"]);
  const db = createAdminClient();
  const { data: auth, error } = await db.auth.admin.listUsers({ page, perPage: USER_PAGE_SIZE });
  if (error) throw new Error(error.message);
  const ids = auth.users.map((u) => u.id);
  const { data: profiles } = await db.from("profiles").select("id, full_name, role, is_active").in("id", ids);
  const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
  const rows = auth.users
    .map((u) => ({
      id: u.id,
      email: u.email ?? "",
      fullName: byId.get(u.id)?.full_name ?? "",
      role: byId.get(u.id)?.role ?? "PATIENT",
      isActive: byId.get(u.id)?.is_active ?? false,
      lastSignIn: u.last_sign_in_at ?? null,
      isMe: u.id === me.id,
    }))
    .filter((u) => !role || u.role === role);
  return { rows, hasMore: auth.users.length === USER_PAGE_SIZE };
}
