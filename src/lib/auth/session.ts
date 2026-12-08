import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { homeForRole, type AppRole } from "./roles";
import { localizePath } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/request";

export type SessionProfile = {
  id: string;
  email: string | null;
  fullName: string;
  role: AppRole;
};

/**
 * Profil pengguna terverifikasi untuk request ini (null bila tidak login / nonaktif).
 * Identitas berasal dari JWT yang diverifikasi (getClaims), role dari tabel profiles — bukan dari browser.
 */
export const getSessionProfile = cache(async (): Promise<SessionProfile | null> => {
  // Otorisasi selalu dievaluasi per request (tidak pernah ikut prerender/prefetch).
  // Juga mencegah Supabase memanggil Date.now() saat prerender (cek kedaluwarsa token).
  await connection();
  const supabase = await createClient();
  const { data: claims, error } = await supabase.auth.getClaims();
  if (error || !claims?.claims.sub) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, role, is_active")
    .eq("id", claims.claims.sub)
    .maybeSingle();
  if (!profile || !profile.is_active) return null;

  return {
    id: profile.id,
    email: typeof claims.claims.email === "string" ? claims.claims.email : null,
    fullName: profile.full_name,
    role: profile.role,
  };
});

/** Wajib login dengan salah satu role; dipakai di layout/page/server action terproteksi. */
export async function requireRole(roles: readonly AppRole[], nextPath?: string): Promise<SessionProfile> {
  const profile = await getSessionProfile();
  if (!profile || !roles.includes(profile.role)) {
    const locale = await getRequestLocale();
    const login = localizePath(locale, "/masuk");
    if (!profile) redirect(nextPath ? `${login}?next=${encodeURIComponent(localizePath(locale, nextPath))}` : login);
    // Role tidak sesuai: arahkan ke area miliknya sendiri (tidak membocorkan isi halaman).
    redirect(localizePath(locale, homeForRole(profile.role)));
  }
  return profile;
}
