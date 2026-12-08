import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/auth/roles";
import { loginPath } from "@/i18n/route-locale";
import { splitLocale } from "@/i18n/config";

const OTP_TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/** Tujuan yang sah setelah verifikasi email (allow-list; lapisan kedua setelah safeNextPath). */
const ALLOWED_NEXT = [/^\/$/, /^\/patient(\/|$)/, /^\/reset-password$/, /^\/booking(\?|$)/];

/** Verifikasi tautan email Supabase (konfirmasi akun & reset kata sandi). */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const candidate = safeNextPath(searchParams.get("next"));
  const logical = candidate ? splitLocale(candidate.split("?")[0]).path + candidate.slice(candidate.split("?")[0].length) : null;
  const next = candidate && logical && ALLOWED_NEXT.some((r) => r.test(logical)) ? candidate : "/";

  if (tokenHash && type && OTP_TYPES.includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(next, request.url));
  }
  return NextResponse.redirect(new URL(`${loginPath(request)}?error=link`, request.url));
}
