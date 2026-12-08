import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { oauthNextPath } from "@/lib/auth/oauth";
import { loginPath } from "@/i18n/route-locale";

/**
 * Callback OAuth Google. Akun baru otomatis menjadi PASIEN (trigger handle_new_user;
 * role tidak pernah diambil dari data provider). Login Google hanya untuk pasien:
 * akun staf/dokter wajib memakai email & kata sandi.
 */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = oauthNextPath(request.nextUrl.searchParams.get("next"));
  const fail = (reason: string) => NextResponse.redirect(new URL(`${loginPath(request)}?error=${reason}`, request.url));
  if (!code) return fail("oauth");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return fail("oauth");

  const { data: profile } = await supabase.from("profiles").select("role, is_active").eq("id", data.user.id).maybeSingle();
  if (!profile?.is_active) {
    await supabase.auth.signOut();
    return fail("inactive");
  }
  if (profile.role !== "PATIENT") {
    await supabase.auth.signOut();
    return fail("staff-oauth");
  }
  return NextResponse.redirect(new URL(next, request.url));
}
