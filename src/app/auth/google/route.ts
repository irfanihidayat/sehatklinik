import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { oauthNextPath, oauthOrigin } from "@/lib/auth/oauth";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { loginPath } from "@/i18n/route-locale";

/**
 * Mulai login/daftar dengan Google (Supabase OAuth, PKCE).
 * Dipanggil lewat tautan biasa (GET), bukan form: CSP `form-action 'self'` memblokir
 * redirect lintas origin setelah submit form.
 */
export async function GET(request: NextRequest) {
  if (!(await rateLimit("loginIp", await clientIp()))) {
    return NextResponse.redirect(new URL(`${loginPath(request)}?error=rate`, request.url));
  }
  const next = oauthNextPath(request.nextUrl.searchParams.get("next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${oauthOrigin(request.url)}/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) return NextResponse.redirect(new URL(`${loginPath(request)}?error=oauth`, request.url));
  return NextResponse.redirect(data.url);
}
