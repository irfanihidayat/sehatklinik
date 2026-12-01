import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { supabaseAnonKey, supabaseUrl } from "./env";

/**
 * Client anonim TANPA cookie: hanya melihat data publik (RLS role `anon`).
 * Aman dipakai di dalam fungsi `'use cache'` karena hasilnya sama untuk semua pengunjung.
 */
export function createPublicClient() {
  return createClient<Database>(supabaseUrl(), supabaseAnonKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
