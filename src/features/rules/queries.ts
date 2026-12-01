import "server-only";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/** Nilai aturan terkini dari database (bukan cache publik) untuk form admin. */
export async function readRulesForEdit(): Promise<Record<string, unknown>> {
  await requireRole(["ADMIN"]);
  const supabase = await createClient();
  const { data, error } = await supabase.from("clinic_rules").select("key, value_json");
  if (error) throw new Error(error.message);
  return Object.fromEntries(data.map((r) => [r.key, r.value_json]));
}
