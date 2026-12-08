import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { PROTECTED_AREAS } from "@/lib/auth/roles";
import { DEFAULT_LOCALE, isUnlocalized, LOCALE_COOKIE, localizePath, splitLocale } from "@/i18n/config";

/**
 * 1. Routing bahasa: "/x" (Indonesia) di-rewrite ke "/id/x"; "/en/x" diteruskan; "/id/x" yang
 *    diketik langsung di-redirect ke "/x" (satu URL kanonik per halaman).
 * 2. Menyegarkan sesi Supabase dan pengecekan optimistis (sudah login atau belum).
 *    Otorisasi role yang sebenarnya dilakukan di server (requireRole + RLS), bukan di sini.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // URL internal "/id/..." tidak dipakai publik.
  if (pathname === `/${DEFAULT_LOCALE}` || pathname.startsWith(`/${DEFAULT_LOCALE}/`)) {
    const url = request.nextUrl.clone();
    url.pathname = splitLocale(pathname).path;
    return NextResponse.redirect(url, 308);
  }

  const unlocalized = isUnlocalized(pathname);
  const { locale, path } = splitLocale(pathname);

  const pending: { name: string; value: string; options?: Parameters<NextResponse["cookies"]["set"]>[2] }[] = [];
  const pendingHeaders: Record<string, string> = {};
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          pending.push(...cookiesToSet);
          Object.assign(pendingHeaders, headers ?? {});
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims.sub);

  const logical = unlocalized ? pathname : path;
  const isProtected = PROTECTED_AREAS.some((a) => logical === a.prefix || logical.startsWith(`${a.prefix}/`));
  let response: NextResponse;
  if (isProtected && !isLoggedIn) {
    const url = request.nextUrl.clone();
    url.pathname = localizePath(unlocalized ? DEFAULT_LOCALE : locale, "/masuk");
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    response = NextResponse.redirect(url);
  } else if (!unlocalized && locale === DEFAULT_LOCALE) {
    const url = request.nextUrl.clone();
    url.pathname = `/${DEFAULT_LOCALE}${pathname === "/" ? "" : pathname}`;
    response = NextResponse.rewrite(url, { request });
  } else {
    response = NextResponse.next({ request });
  }

  for (const { name, value, options } of pending) response.cookies.set(name, value, options);
  for (const [k, v] of Object.entries(pendingHeaders)) response.headers.set(k, v);
  // Bahasa terakhir yang dikunjungi; dipakai Server Action untuk pesan & redirect.
  if (!unlocalized && request.cookies.get(LOCALE_COOKIE)?.value !== locale) {
    response.cookies.set(LOCALE_COOKIE, locale, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  }
  return response;
}

export const config = {
  matcher: ["/((?!api/webhooks|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)"],
};
