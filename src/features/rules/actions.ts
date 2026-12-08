"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAudit } from "@/server/audit";
import { TAGS } from "@/features/public/cache-tags";
import type { FormState } from "@/features/auth/form-state";
import type { Json } from "@/types/database";
import { changedKeys, RULE_GROUPS, type RuleGroup } from "./schemas";

export async function saveRules(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const group = String(fd.get("group") ?? "") as RuleGroup;
  const schema = RULE_GROUPS[group];
  if (!schema) return { status: "error", message: "Kelompok aturan tidak valid." };

  const raw = Object.fromEntries([...fd.entries()].filter(([k]) => k !== "group").map(([k, v]) => [k, String(v)]));
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Periksa kembali isian Anda.",
      fieldErrors: z.flattenError(parsed.error as z.ZodError).fieldErrors as FormState["fieldErrors"],
      values: raw,
    };
  }

  const supabase = await createClient();
  const after = parsed.data as Record<string, unknown>;
  const { data: rows } = await supabase.from("clinic_rules").select("key, value_json").in("key", Object.keys(after));
  const before = Object.fromEntries((rows ?? []).map((r) => [r.key, r.value_json]));
  const changed = changedKeys(before, after);
  if (changed.length === 0) return { status: "success", message: "Tidak ada perubahan." };

  const { error } = await supabase.from("clinic_rules").upsert(
    changed.map((key) => ({ key, value_json: after[key] as NonNullable<Json>, updated_by: actor.id })),
  );
  if (error) return { status: "error", message: "Gagal menyimpan aturan." };

  await writeAudit({
    actorId: actor.id,
    action: "rules.update",
    entityType: "clinic_rules",
    entityId: changed.join(","),
    before: Object.fromEntries(changed.map((k) => [k, before[k] ?? null])),
    after: Object.fromEntries(changed.map((k) => [k, after[k]])),
  });
  updateTag(TAGS.rules);
  refresh();
  return { status: "success", message: `Aturan disimpan (${changed.length} perubahan). Berlaku untuk booking & tindakan berikutnya.` };
}
