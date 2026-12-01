import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";

/**
 * Catat tindakan administratif. Ditulis lewat service role karena audit_logs tidak
 * memiliki policy INSERT untuk client. Gagal mencatat tidak membatalkan aksi, tetapi dilaporkan ke log server.
 */
export async function writeAudit(entry: {
  actorId: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
}): Promise<void> {
  const { error } = await createAdminClient().from("audit_logs").insert({
    actor_profile_id: entry.actorId,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId ?? null,
    before_json: (entry.before ?? null) as Json,
    after_json: (entry.after ?? null) as Json,
  });
  if (error) console.error("[audit] gagal mencatat", { action: entry.action, entityType: entry.entityType, code: error.code });
}
