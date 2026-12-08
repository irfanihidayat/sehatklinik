import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronLeft, ChevronRight, Filter, RotateCcw, Wallet } from "lucide-react";
import { listPayments, PAYMENT_PAGE_SIZE, type PaymentStatus } from "@/features/payments/queries";
import { isRealDate } from "@/features/schedules/logic";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label, Select } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataView } from "@/components/admin/data-view";
import { formatDateTime, formatRupiah } from "@/lib/format";

export const metadata: Metadata = { title: "Pembayaran" };

const STATUSES: [PaymentStatus, string][] = [
  ["UNPAID", "Belum dibayar"], ["PENDING", "Pending"], ["PAID", "Lunas"], ["FAILED", "Gagal"], ["EXPIRED", "Kedaluwarsa"],
  ["CANCELLED", "Dibatalkan"], ["PARTIALLY_REFUNDED", "Refund sebagian"], ["REFUNDED", "Refund penuh"],
];
const TYPE: Record<string, string> = { FULL: "Penuh", DEPOSIT: "DP", ONSITE: "Di klinik" };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function PaymentsPage({ searchParams }: PageProps<"/admin/payments">) {
  await connection();
  const sp = await searchParams;
  const f = {
    status: STATUSES.some(([s]) => s === one(sp.status)) ? (one(sp.status) as PaymentStatus) : undefined,
    attention: one(sp.perhatian) === "1",
    q: one(sp.q).slice(0, 60),
    from: isRealDate(one(sp.dari)) ? one(sp.dari) : undefined,
    to: isRealDate(one(sp.sampai)) ? one(sp.sampai) : undefined,
    page: Math.max(1, Number.parseInt(one(sp.hal), 10) || 1),
  };
  const { rows, total } = await listPayments(f);
  const pages = Math.max(1, Math.ceil(total / PAYMENT_PAGE_SIZE));
  const href = (p: number) => {
    const params = new URLSearchParams();
    for (const k of ["status", "perhatian", "q", "dari", "sampai"]) if (one(sp[k])) params.set(k, one(sp[k]));
    params.set("hal", String(p));
    return `/admin/payments?${params}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Pembayaran" description="Status online hanya berubah lewat verifikasi gateway; refund dicatat terpisah sebagai proses manual." />
      <Card>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" role="search">
            <div className="space-y-1.5"><Label htmlFor="q">Kode booking / order</Label><Input id="q" name="q" defaultValue={f.q} placeholder="SK…" /></div>
            <div className="space-y-1.5">
              <Label htmlFor="status">Status</Label>
              <Select id="status" name="status" defaultValue={f.status ?? ""}>
                <option value="">Semua</option>
                {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
            </div>
            <div className="space-y-1.5"><Label htmlFor="dari">Dari</Label><Input id="dari" name="dari" type="date" defaultValue={f.from} /></div>
            <div className="space-y-1.5"><Label htmlFor="sampai">Sampai</Label><Input id="sampai" name="sampai" type="date" defaultValue={f.to} /></div>
            <div className="flex flex-col justify-end gap-2">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="perhatian" value="1" defaultChecked={f.attention} className="h-4 w-4 accent-[var(--primary)]" /> Perlu tindakan</label>
              <div className="flex gap-2">
                <button type="submit" className={buttonVariants({ size: "sm" })}><Filter className="h-4 w-4" aria-hidden /> Terapkan</button>
                <Link prefetch={false} href="/admin/payments" className={buttonVariants({ size: "sm", variant: "ghost" })}><RotateCcw className="h-4 w-4" aria-hidden /> Reset</Link>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {rows.length === 0 ? (
        <EmptyState icon={Wallet} title="Tidak ada pembayaran" />
      ) : (
        <DataView
          storageKey="admin-payments"
          columns={[
            { key: "date", label: "Tanggal", className: "whitespace-nowrap text-xs" },
            { key: "booking", label: "Booking", hideInCard: true },
            { key: "patient", label: "Pasien" },
            { key: "type", label: "Jenis" },
            { key: "amount", label: "Nominal" },
            { key: "status", label: "Status" },
            { key: "order", label: "Order ID", className: "font-mono text-xs text-muted" },
          ]}
          rows={rows.map((p) => {
            const booking = <Link prefetch={false} href={`/admin/bookings/${p.bookings.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">{p.bookings.booking_code}</Link>;
            const order = p.gateway === "onsite" ? "—" : p.gateway_order_id;
            return {
              id: p.id,
              label: `${p.bookings.booking_code} ${formatRupiah(p.amount)}`,
              title: booking,
              cells: {
                date: formatDateTime(p.paid_at ?? p.created_at),
                booking,
                patient: p.bookings.patients?.full_name,
                type: TYPE[p.payment_type],
                amount: <>{formatRupiah(p.amount)}{Number(p.refunded_amount) > 0 ? <span className="block text-xs text-muted">refund {formatRupiah(p.refunded_amount)}</span> : null}</>,
                status: <><StatusBadge kind="payment" status={p.status} />{p.needs_attention ? <Badge tone="danger" className="ml-1">Perlu tindakan</Badge> : null}</>,
                order,
              },
              csv: {
                Tanggal: formatDateTime(p.paid_at ?? p.created_at),
                Booking: p.bookings.booking_code,
                Pasien: p.bookings.patients?.full_name ?? "",
                Jenis: TYPE[p.payment_type] ?? p.payment_type,
                Nominal: String(p.amount),
                Refund: String(p.refunded_amount ?? 0),
                Status: p.status,
                "Perlu tindakan": p.needs_attention ? "Ya" : "Tidak",
                "Order ID": order ?? "",
              },
            };
          })}
        />
      )}
      <nav aria-label="Halaman" className="flex items-center justify-between text-sm">
        <span className="text-muted">{total} pembayaran · halaman {f.page} dari {pages}</span>
        <span className="flex gap-2">
          {f.page > 1 ? <Link prefetch={false} href={href(f.page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}><ChevronLeft className="h-4 w-4" aria-hidden /> Sebelumnya</Link> : null}
          {f.page < pages ? <Link prefetch={false} href={href(f.page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Berikutnya <ChevronRight className="h-4 w-4" aria-hidden /></Link> : null}
        </span>
      </nav>
    </div>
  );
}
