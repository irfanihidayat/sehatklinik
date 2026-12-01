import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import type { Database } from "@/types/database";
import { supabaseAnonKey, supabaseUrl } from "./env";

/** Client per-request dengan sesi pengguna; seluruh query tunduk pada RLS. */
export async function createClient() {
  // Data berbasis sesi selalu per request; tidak pernah ikut prerender/prefetch.
  await connection();
  const cookieStore = await cookies();
  return createServerClient<Database>(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Dipanggil dari Server Component: cookie tidak bisa ditulis; proxy.ts yang menyegarkan sesi.
        }
      },
    },
  });
}
