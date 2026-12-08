import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { listNotificationLogs, listTemplatesWithRules, type NotificationStatus } from "@/features/notifications/queries";
import { retryNotification } from "@/features/notifications/actions";
import { getWhatsAppProvider } from "@/server/integrations/whatsapp/provider";
import { ProviderPanel } from "@/components/admin/whatsapp/test-send";
import { TemplateEditor } from "@/components/admin/whatsapp/template-editor";
import { ActionButton } from "@/components/forms/confirm-action";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { DataView } from "@/components/admin/data-view";
import { bulkRetryNotifications } from "@/features/admin/bulk-actions";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "WhatsApp" };

const STATUS: Record<NotificationStatus, [string, NonNullable<BadgeProps["tone"]>]> = {
  PENDING: ["Menunggu", "neutral"],
  PROCESSING: ["Diproses", "info"],
  SENT: ["Diterima provider", "success"],
  SIMULATED: ["Simulasi (tidak dikirim)", "warning"],
  SKIPPED: ["Dilewati", "neutral"],
  FAILED: ["Gagal, akan dicoba ulang", "warning"],
  PERMANENT_FAILURE: ["Gagal permanen", "danger"],
};

export default async function WhatsAppPage({ searchParams }: PageProps<"/admin/whatsapp">) {
  await connection();
  const sp = await searchParams;
  const rawStatus = Array.isArray(sp.status) ? sp.status[0] : sp.status;
  const status = rawStatus && rawStatus in STATUS ? (rawStatus as NotificationStatus) : undefined;
  const page = Math.max(1, Number.parseInt(String(sp.hal ?? "1"), 10) || 1);
  const [templates, logs] = await Promise.all([listTemplatesWithRules(), listNotificationLogs(status, page)]);
  const provider = getWhatsAppProvider();
  const pages = Math.max(1, Math.ceil(logs.total / 25));
  const href = (p: number, s = status) => `/admin/whatsapp?${new URLSearchParams({ ...(s ? { status: s } : {}), hal: String(p) })}#log`;

  return (
    <div className="space-y-8">
      <PageHeader title="WhatsApp" description="Template, aturan pengiriman, dan log notifikasi pasien." />
      <ProviderPanel provider={provider.name} simulated={provider.simulated} templates={templates.map((t) => ({ key: t.key, name: t.name }))} />

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Template & aturan</h2>
        <p className="text-sm text-muted">Jangan memasukkan diagnosis atau detail medis ke dalam pesan.</p>
        {templates.map((t) => <TemplateEditor key={t.id} template={t} rule={t.rule} />)}
      </section>

      <section id="log" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Log pengiriman</h2>
          <nav aria-label="Filter status" className="flex flex-wrap gap-1">
            <Link prefetch={false} href={href(1, undefined)} className={buttonVariants({ size: "sm", variant: status ? "ghost" : "secondary" })}>Semua</Link>
            {(["PERMANENT_FAILURE", "FAILED", "SENT", "SIMULATED", "PENDING"] as const).map((s) => (
              <Link prefetch={false} key={s} href={href(1, s)} className={buttonVariants({ size: "sm", variant: status === s ? "secondary" : "ghost" })}>{STATUS[s][0]}</Link>
            ))}
          </nav>
        </div>
        {logs.rows.length === 0 ? (
          <EmptyState title="Belum ada log" />
        ) : (
          <DataView
            storageKey="admin-whatsapp-logs"
            columns={[
              { key: "time", label: "Waktu", className: "whitespace-nowrap text-xs" },
              { key: "event", label: "Event", className: "text-xs", hideInCard: true },
              { key: "booking", label: "Booking" },
              { key: "destination", label: "Tujuan", className: "font-mono text-xs" },
              { key: "status", label: "Status" },
              { key: "note", label: "Keterangan", className: "max-w-48 truncate text-xs text-muted" },
              { key: "action", label: "Aksi" },
            ]}
            rows={logs.rows.map((l) => {
              const retryable = l.status === "FAILED" || l.status === "PERMANENT_FAILURE";
              const event = l.event_key ?? l.template_key;
              return {
                id: l.id,
                label: `${event} ${formatDateTime(l.sent_at ?? l.scheduled_for)}`,
                title: <span className="text-xs">{event}</span>,
                cells: {
                  time: formatDateTime(l.sent_at ?? l.scheduled_for),
                  event,
                  booking: l.bookings ? <Link prefetch={false} href={`/admin/bookings/${l.bookings.id}`} className="font-mono text-xs text-primary hover:underline">{l.bookings.booking_code}</Link> : <span className="text-xs text-muted">—</span>,
                  destination: l.destination_masked,
                  status: <><Badge tone={STATUS[l.status][1]}>{STATUS[l.status][0]}</Badge>{l.attempt_count > 1 ? <span className="ml-1 text-xs text-muted">×{l.attempt_count}</span> : null}</>,
                  note: <span title={l.last_error ?? undefined}>{l.last_error ?? ""}</span>,
                  action: retryable ? (
                    <ActionButton action={retryNotification} fields={{ id: l.id }} showSuccess><RefreshCw className="h-4 w-4" aria-hidden /> Kirim ulang</ActionButton>
                  ) : null,
                },
                csv: {
                  Waktu: formatDateTime(l.sent_at ?? l.scheduled_for),
                  Event: event ?? "",
                  Booking: l.bookings?.booking_code ?? "",
                  Tujuan: l.destination_masked ?? "",
                  Status: STATUS[l.status][0],
                  Percobaan: String(l.attempt_count),
                  Keterangan: l.last_error ?? "",
                },
              };
            })}
            bulkActions={[
              { key: "retry", label: "Kirim ulang", icon: "refresh", confirm: "Notifikasi gagal yang dipilih akan diantrekan ulang. Log dengan status lain dilewati.", action: bulkRetryNotifications },
            ]}
          />
        )}
        <nav aria-label="Halaman log" className="flex items-center justify-between text-sm">
          <span className="text-muted">{logs.total} log · halaman {page} dari {pages}</span>
          <span className="flex gap-2">
            {page > 1 ? <Link prefetch={false} href={href(page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}><ChevronLeft className="h-4 w-4" aria-hidden /> Sebelumnya</Link> : null}
            {page < pages ? <Link prefetch={false} href={href(page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Berikutnya <ChevronRight className="h-4 w-4" aria-hidden /></Link> : null}
          </span>
        </nav>
      </section>
    </div>
  );
}
