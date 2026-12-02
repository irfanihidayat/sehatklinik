import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { CheckCircle2, XCircle } from "lucide-react";
import { getWhatsAppProvider } from "@/server/integrations/whatsapp/provider";
import { getJobHealth, STALE_MINUTES } from "@/features/jobs/queries";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Pengaturan" };

/** Status konfigurasi tanpa pernah menampilkan nilai secret. */
function Row({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <li className="flex gap-3 py-3">
      <Icon className={ok ? "h-5 w-5 shrink-0 text-primary" : "h-5 w-5 shrink-0 text-danger"} aria-hidden />
      <div className="min-w-0"><p className="font-medium">{label}</p><p className="break-words text-sm text-muted [overflow-wrap:anywhere]">{detail}</p></div>
    </li>
  );
}

export default async function SettingsPage() {
  await connection();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const midtransKey = process.env.MIDTRANS_SERVER_KEY ?? "";
  const prod = process.env.MIDTRANS_IS_PRODUCTION === "true";
  const wa = getWhatsAppProvider();
  const cron = (process.env.CRON_SECRET ?? "").length >= 16;
  const jobs = await getJobHealth();

  return (
    <div className="space-y-6">
      <PageHeader title="Pengaturan" description="Status integrasi dan tautan pengaturan. Nilai secret tidak pernah ditampilkan." />
      <Card>
        <CardContent>
          <p className="font-semibold">Status sistem</p>
          <ul className="divide-y divide-border">
            <Row ok={Boolean(midtransKey)} label={`Midtrans — ${prod ? "PRODUCTION" : "Sandbox"}`}
              detail={midtransKey ? `Server key terkonfigurasi. URL notifikasi untuk dashboard Midtrans: ${appUrl || "<NEXT_PUBLIC_APP_URL>"}/api/webhooks/midtrans` : "MIDTRANS_SERVER_KEY belum diisi; pembayaran online tidak tersedia."} />
            <Row ok={!wa.simulated} label={`WhatsApp — ${wa.simulated ? "mode simulasi" : wa.name}`}
              detail={wa.simulated ? (process.env.WHATSAPP_DRY_RUN === "true" ? "WHATSAPP_DRY_RUN aktif: pesan tidak dikirim." : "Token belum diisi: pesan tidak dikirim.") : "Token terkonfigurasi. Uji koneksi di halaman WhatsApp."} />
            <Row ok={cron} label="Cron (pengingat & kedaluwarsa)"
              detail={cron ? "CRON_SECRET terkonfigurasi. Pastikan jadwal cron aktif di platform hosting." : "CRON_SECRET belum diisi (min. 16 karakter); pengingat tidak akan terkirim."} />
            <Row ok={Boolean(appUrl) && !appUrl.includes("localhost")} label="URL aplikasi"
              detail={appUrl ? `${appUrl}${appUrl.includes("localhost") ? " (lokal — ganti saat deploy)" : ""}` : "NEXT_PUBLIC_APP_URL belum diisi."} />
          </ul>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="space-y-3">
          <p className="font-semibold">Job terjadwal</p>
          <p className="text-sm text-muted">Dipanggil oleh penjadwal (cron) dengan <code>Authorization: Bearer CRON_SECRET</code>. Disarankan tiap 5 menit.</p>
          <ul className="divide-y divide-border">
            {jobs.map((j) => (
              <li key={j.key} className="space-y-1 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{j.label}</span>
                  {j.failing ? <Badge tone="danger">Run terakhir gagal</Badge> : j.stale ? <Badge tone="warning">Tidak berjalan &gt; {STALE_MINUTES} menit</Badge> : <Badge tone="success">Normal</Badge>}
                </div>
                <p className="font-mono text-xs text-muted [overflow-wrap:anywhere]">{j.path}</p>
                <p className="text-sm text-muted">
                  Sukses terakhir: {j.lastSuccess ? `${formatDateTime(j.lastSuccess.started_at)} WIB` : "belum pernah"}
                  {j.lastSuccess?.summary ? <span className="block font-mono text-xs [overflow-wrap:anywhere]">{JSON.stringify(j.lastSuccess.summary)}</span> : null}
                </p>
                {j.failing && j.last?.error ? <p className="text-sm text-danger">{j.last.error}</p> : null}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          ["/admin/rules", "Aturan klinik", "Booking, pembayaran, pembatalan."],
          ["/admin/cms/klinik", "Info klinik & SEO", "Nama, alamat, kontak, jam operasional."],
          ["/admin/whatsapp", "WhatsApp", "Template, aturan notifikasi, log."],
          ["/admin/users", "Pengguna & role", "Akun staf, role, status."],
        ].map(([href, title, text]) => (
          <Link prefetch={false} key={href} href={href} className="rounded-[var(--radius-card)] border border-border bg-surface p-4 hover:bg-mint/40">
            <p className="font-semibold">{title}</p><p className="text-sm text-muted">{text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
