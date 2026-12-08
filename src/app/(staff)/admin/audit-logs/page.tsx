import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronLeft, ChevronRight, Filter, ScrollText } from "lucide-react";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Label, Select } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { DataView } from "@/components/admin/data-view";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Audit log" };

const PAGE = 30;
const ENTITIES = ["bookings", "payments", "patients", "profiles", "doctors", "services", "doctor_schedules", "schedule_exceptions",
  "clinic_rules", "site_pages", "site_settings", "faqs", "notification_templates", "notification_rules", "notification_logs"];

export default async function AuditLogsPage({ searchParams }: PageProps<"/admin/audit-logs">) {
  await connection();
  await requireRole(["ADMIN"]);
  const sp = await searchParams;
  const entity = ENTITIES.includes(String(sp.entitas)) ? String(sp.entitas) : undefined;
  const page = Math.max(1, Number.parseInt(String(sp.hal ?? "1"), 10) || 1);
  const supabase = await createClient();
  let q = supabase.from("audit_logs").select("id, created_at, action, entity_type, entity_id, before_json, after_json, profiles(full_name)", { count: "exact" });
  if (entity) q = q.eq("entity_type", entity);
  const { data, error, count } = await q.order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (error) throw new Error(error.message);
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const href = (p: number) => `/admin/audit-logs?${new URLSearchParams({ ...(entity ? { entitas: entity } : {}), hal: String(p) })}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Audit log" description="Catatan tindakan administratif. Tidak dapat diubah dari aplikasi." />
      <form className="flex items-end gap-2">
        <div className="space-y-1.5">
          <Label htmlFor="entitas">Entitas</Label>
          <Select id="entitas" name="entitas" defaultValue={entity ?? ""} className="w-56">
            <option value="">Semua</option>
            {ENTITIES.map((e) => <option key={e} value={e}>{e}</option>)}
          </Select>
        </div>
        <button type="submit" className={buttonVariants({ variant: "outline" })}><Filter className="h-4 w-4" aria-hidden /> Terapkan</button>
      </form>
      {!data.length ? (
        <EmptyState icon={ScrollText} title="Belum ada catatan" />
      ) : (
        <DataView
          storageKey="admin-audit-logs"
          columns={[
            { key: "time", label: "Waktu", className: "whitespace-nowrap text-xs" },
            { key: "actor", label: "Pelaku", className: "text-sm" },
            { key: "action", label: "Aksi", className: "font-mono text-xs", hideInCard: true },
            { key: "entity", label: "Entitas", className: "text-xs" },
            { key: "detail", label: "Detail" },
          ]}
          rows={data.map((l) => ({
            id: l.id,
            label: `${l.action} ${formatDateTime(l.created_at)}`,
            title: <span className="font-mono text-xs">{l.action}</span>,
            cells: {
              time: formatDateTime(l.created_at),
              actor: l.profiles?.full_name || "—",
              action: l.action,
              entity: <>{l.entity_type}<span className="block max-w-40 truncate font-mono text-muted" title={l.entity_id ?? ""}>{l.entity_id}</span></>,
              detail: l.before_json || l.after_json ? (
                <details className="text-xs">
                  <summary className="cursor-pointer text-primary">Lihat</summary>
                  <pre className="mt-1 max-h-48 max-w-md overflow-auto whitespace-pre-wrap break-all rounded bg-mint/40 p-2">
                    {JSON.stringify({ sebelum: l.before_json, sesudah: l.after_json }, null, 2)}
                  </pre>
                </details>
              ) : "—",
            },
            csv: {
              Waktu: formatDateTime(l.created_at),
              Pelaku: l.profiles?.full_name || "",
              Aksi: l.action,
              Entitas: l.entity_type,
              "ID entitas": l.entity_id ?? "",
              Detail: l.before_json || l.after_json ? JSON.stringify({ sebelum: l.before_json, sesudah: l.after_json }) : "",
            },
          }))}
        />
      )}
      <nav aria-label="Halaman" className="flex items-center justify-between text-sm">
        <span className="text-muted">{count ?? 0} catatan · halaman {page} dari {pages}</span>
        <span className="flex gap-2">
          {page > 1 ? <Link prefetch={false} href={href(page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}><ChevronLeft className="h-4 w-4" aria-hidden /> Sebelumnya</Link> : null}
          {page < pages ? <Link prefetch={false} href={href(page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Berikutnya <ChevronRight className="h-4 w-4" aria-hidden /></Link> : null}
        </span>
      </nav>
    </div>
  );
}
