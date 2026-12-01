import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Wallet } from "lucide-react";
import { listPayments, PAYMENT_PAGE_SIZE, type PaymentStatus } from "@/features/payments/queries";
import { isRealDate } from "@/features/schedules/logic";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label, Select } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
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
                <button type="submit" className={buttonVariants({ size: "sm" })}>Terapkan</button>
                <Link href="/admin/payments" className={buttonVariants({ size: "sm", variant: "ghost" })}>Reset</Link>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {rows.length === 0 ? (
        <EmptyState icon={Wallet} title="Tidak ada pembayaran" />
      ) : (
        <Table>
          <THead><TR><TH>Tanggal</TH><TH>Booking</TH><TH>Pasien</TH><TH>Jenis</TH><TH>Nominal</TH><TH>Status</TH><TH>Order ID</TH></TR></THead>
          <TBody>
            {rows.map((p) => (
              <TR key={p.id}>
                <TD className="whitespace-nowrap text-xs">{formatDateTime(p.paid_at ?? p.created_at)}</TD>
                <TD><Link href={`/admin/bookings/${p.bookings.id}`} className="font-mono text-xs font-semibold text-primary hover:underline">{p.bookings.booking_code}</Link></TD>
                <TD>{p.bookings.patients?.full_name}</TD>
                <TD>{TYPE[p.payment_type]}</TD>
                <TD>
                  {formatRupiah(p.amount)}
                  {Number(p.refunded_amount) > 0 ? <span className="block text-xs text-muted">refund {formatRupiah(p.refunded_amount)}</span> : null}
                </TD>
                <TD><StatusBadge kind="payment" status={p.status} />{p.needs_attention ? <Badge tone="danger" className="ml-1">Perlu tindakan</Badge> : null}</TD>
                <TD className="font-mono text-xs text-muted">{p.gateway === "onsite" ? "—" : p.gateway_order_id}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
      <nav aria-label="Halaman" className="flex items-center justify-between text-sm">
        <span className="text-muted">{total} pembayaran · halaman {f.page} dari {pages}</span>
        <span className="flex gap-2">
          {f.page > 1 ? <Link href={href(f.page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Sebelumnya</Link> : null}
          {f.page < pages ? <Link href={href(f.page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Berikutnya</Link> : null}
        </span>
      </nav>
    </div>
  );
}
