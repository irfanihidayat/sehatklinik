import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { AlertTriangle, CalendarDays, ClipboardList, TrendingUp, Wallet } from "lucide-react";
import { getDashboard } from "@/features/admin/dashboard";
import { clinicTimeOf, formatClinicDate } from "@/features/bookings/time";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatRupiah } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard Admin" };

function Metric({ icon: Icon, label, value, hint }: { icon: typeof CalendarDays; label: string; value: string; hint: string }) {
  return (
    <Card>
      <CardContent className="flex gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-mint text-primary"><Icon className="h-5 w-5" aria-hidden /></span>
        <div className="min-w-0">
          <p className="text-sm text-muted">{label}</p>
          <p className="text-2xl font-bold">{value}</p>
          <p className="text-xs text-muted">{hint}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export default async function AdminDashboardPage() {
  await connection();
  const { role, summary: s, todayRows } = await getDashboard();
  const max = Math.max(1, ...s.trend.map((t) => t.count));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`${formatClinicDate(s.today)} · semua waktu WIB`}
        actions={<Link prefetch={false} href="/admin/bookings" className={buttonVariants({ variant: "outline" })}>Kelola booking</Link>}
      />

      {s.payments_need_attention > 0 ? (
        <Alert tone="danger" title={`${s.payments_need_attention} pembayaran perlu tindakan`}>
          Pembayaran diterima untuk booking yang sudah ditutup atau datanya tidak sesuai. <Link prefetch={false} href="/admin/payments?perhatian=1" className="font-semibold underline">Lihat pembayaran</Link>
        </Alert>
      ) : null}
      {s.failed_notifications_7d > 0 && role === "ADMIN" ? (
        <Alert tone="warning" title={`${s.failed_notifications_7d} notifikasi WhatsApp gagal (7 hari)`}>
          <Link prefetch={false} href="/admin/whatsapp?status=PERMANENT_FAILURE#log" className="font-semibold underline">Lihat log</Link>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={CalendarDays} label="Appointment hari ini" value={String(s.today_appointments)} hint={`${s.today_waiting_checkin} menunggu check-in`} />
        <Metric icon={ClipboardList} label="Booking dibuat bulan ini" value={String(s.bookings_this_month)} hint="Semua status, sejak tanggal 1" />
        <Metric icon={Wallet} label="Menunggu pembayaran" value={String(s.pending_payments)} hint="Belum melewati batas waktu" />
        <Metric icon={TrendingUp} label="Pendapatan terkumpul (bulan ini)" value={formatRupiah(s.collected_this_month)} hint="Uang diterima − refund tercatat" />
      </div>
      <p className="text-xs text-muted">
        Pendapatan diakui bulan ini (tarif booking yang sudah selesai): <strong>{formatRupiah(s.recognized_this_month)}</strong>.
        “Terkumpul” memakai tanggal pembayaran; “diakui” memakai tanggal layanan selesai, sehingga keduanya bisa berbeda.
      </p>

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <section className="space-y-3">
          <h2 className="font-semibold">Jadwal hari ini</h2>
          {todayRows.length === 0 ? (
            <EmptyState icon={CalendarDays} title="Tidak ada appointment hari ini" />
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
              {todayRows.map((b) => (
                <li key={b.id}>
                  <Link prefetch={false} href={`/admin/bookings/${b.id}`} className="flex flex-wrap items-center gap-3 p-3 hover:bg-mint/50">
                    <span className="w-14 font-mono font-semibold">{clinicTimeOf(b.appointment_start)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{b.patients?.full_name}</span>
                      <span className="block text-xs text-muted">{b.services?.name} · {b.doctors?.full_name}</span>
                    </span>
                    <StatusBadge kind="booking" status={b.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-semibold">Booking dibuat (14 hari)</h2>
          <Card>
            <CardContent>
              <div className="flex h-36 items-end gap-1" role="img" aria-label={`Booking per hari: ${s.trend.map((t) => `${t.date} ${t.count}`).join(", ")}`}>
                {s.trend.map((t) => (
                  <div key={t.date} className="flex flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-[10px] text-muted">{t.count || ""}</span>
                    <div className="w-full rounded-t bg-primary/80" style={{ height: `${(t.count / max) * 100}%`, minHeight: t.count ? 4 : 1 }} />
                  </div>
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[10px] text-muted">
                <span>{formatClinicDate(s.trend[0]?.date ?? s.today, "short")}</span>
                <span>Hari ini</span>
              </div>
            </CardContent>
          </Card>
          <div className="grid gap-2">
            <Link prefetch={false} href="/admin/patients" className={buttonVariants({ variant: "outline" })}>Cari pasien</Link>
            <Link prefetch={false} href="/admin/payments" className={buttonVariants({ variant: "outline" })}>Riwayat pembayaran</Link>
            {role === "ADMIN" ? <Link prefetch={false} href="/admin/rules" className={buttonVariants({ variant: "outline" })}>Atur aturan klinik</Link> : null}
          </div>
          {s.trend.every((t) => t.count === 0) ? <p className="text-xs text-muted"><AlertTriangle className="mr-1 inline h-3 w-3" aria-hidden />Belum ada booking dalam 14 hari.</p> : null}
        </section>
      </div>
    </div>
  );
}
