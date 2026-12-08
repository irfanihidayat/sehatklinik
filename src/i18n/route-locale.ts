import type { NextRequest } from "next/server";
import { isLocale, LOCALE_COOKIE, localizePath } from "./config";

/** Halaman login dalam bahasa terakhir pengguna (route handler tidak punya segmen [lang]). */
export function loginPath(request: NextRequest): string {
  const v = request.cookies.get(LOCALE_COOKIE)?.value;
  return localizePath(isLocale(v) ? v : "id", "/masuk");
}
