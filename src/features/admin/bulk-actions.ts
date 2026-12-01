"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAudit } from "@/server/audit";
import { kickOutbox } from "@/server/notifications";
import { TAGS } from "@/features/public/cache-tags";

export type BulkResult = { ok: number; failed: number; message?: string };

const idsSchema = z.array(z.uuid()).min(1).max(200).transform((ids) => [...new Set(ids)]);
const INVALID: BulkResult = { ok: 0, failed: 0, message: "Pilihan tidak valid." };

async function setActive(table: "services" | "doctors", ids: unknown, isActive: boolean): Promise<BulkResult> {
  const actor = await requireRole(["ADMIN"]);
  const parsed = idsSchema.safeParse(ids);
  if (!parsed.success) return INVALID;
  const supabase = await createClient();
  const { data, error } = await supabase.from(table).update({ is_active: isActive }).in("id", parsed.data).select("id");
  if (error) return { ok: 0, failed: parsed.data.length, message: "Gagal menyimpan. Coba lagi." };
  const entity = table === "services" ? "service" : "doctor";
  for (const row of data) {
    await writeAudit({ actorId: actor.id, action: `${entity}.${isActive ? "activate" : "deactivate"}`, entityType: table, entityId: row.id });
  }
  updateTag(TAGS.services);
  updateTag(TAGS.doctors);
  return { ok: data.length, failed: parsed.data.length - data.length };
}

export async function bulkActivateServices(ids: string[]) { return setActive("services", ids, true); }
export async function bulkDeactivateServices(ids: string[]) { return setActive("services", ids, false); }
export async function bulkActivateDoctors(ids: string[]) { return setActive("doctors", ids, true); }
export async function bulkDeactivateDoctors(ids: string[]) { return setActive("doctors", ids, false); }

async function setPagesStatus(ids: unknown, status: "DRAFT" | "PUBLISHED"): Promise<BulkResult> {
  const actor = await requireRole(["ADMIN"]);
  const parsed = idsSchema.safeParse(ids);
  if (!parsed.success) return INVALID;
  const supabase = await createClient();
  const { data, error } = await supabase.from("site_pages").update({ status }).in("id", parsed.data).select("id, slug");
  if (error) return { ok: 0, failed: parsed.data.length, message: "Gagal menyimpan. Coba lagi." };
  for (const page of data) {
    await writeAudit({
      actorId: actor.id,
      action: status === "PUBLISHED" ? "cms.page.publish" : "cms.page.unpublish",
      entityType: "site_pages",
      entityId: page.id,
      after: { status },
    });
    updateTag(TAGS.page(page.slug));
  }
  updateTag(TAGS.pages);
  return { ok: data.length, failed: parsed.data.length - data.length };
}

export async function bulkPublishPages(ids: string[]) { return setPagesStatus(ids, "PUBLISHED"); }
export async function bulkUnpublishPages(ids: string[]) { return setPagesStatus(ids, "DRAFT"); }

/** Hapus halaman non-sistem; halaman sistem dilewati dan dilaporkan. */
export async function bulkDeletePages(ids: string[]): Promise<BulkResult> {
  const actor = await requireRole(["ADMIN"]);
  const parsed = idsSchema.safeParse(ids);
  if (!parsed.success) return INVALID;
  const supabase = await createClient();
  const { data: pages, error } = await supabase.from("site_pages").select("id, slug, title, is_system").in("id", parsed.data);
  if (error) return { ok: 0, failed: parsed.data.length, message: "Gagal menghapus halaman." };
  const deletable = pages.filter((p) => !p.is_system);
  const skipped = pages.length - deletable.length;
  let ok = 0;
  for (const page of deletable) {
    const { error: delError } = await supabase.from("site_pages").delete().eq("id", page.id);
    if (delError) continue;
    ok++;
    await writeAudit({ actorId: actor.id, action: "cms.page.delete", entityType: "site_pages", entityId: page.id, before: page });
    updateTag(TAGS.page(page.slug));
  }
  if (ok) updateTag(TAGS.pages);
  return {
    ok,
    failed: parsed.data.length - ok,
    message: skipped ? `${skipped} halaman sistem dilewati (tidak dapat dihapus).` : undefined,
  };
}

/** Antrekan ulang notifikasi gagal; status lain ditolak oleh RPC dan dihitung gagal. */
export async function bulkRetryNotifications(ids: string[]): Promise<BulkResult> {
  const actor = await requireRole(["ADMIN"]);
  const parsed = idsSchema.safeParse(ids);
  if (!parsed.success) return INVALID;
  const supabase = await createClient();
  let ok = 0;
  let invalidStatus = 0;
  for (const id of parsed.data) {
    const { error } = await supabase.rpc("retry_notification", { p_id: id });
    if (error) {
      if (error.message === "INVALID_STATUS") invalidStatus++;
      continue;
    }
    ok++;
    await writeAudit({ actorId: actor.id, action: "notification.retry", entityType: "notification_logs", entityId: id });
  }
  if (ok) {
    kickOutbox();
    refresh();
  }
  return {
    ok,
    failed: parsed.data.length - ok,
    message: invalidStatus ? `${invalidStatus} notifikasi bukan berstatus gagal sehingga dilewati.` : undefined,
  };
}
