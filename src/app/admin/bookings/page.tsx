import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { CalendarDays } from "lucide-react";
import { ADMIN_PAGE_SIZE, listBookingsForStaff, listFilterOptions, type BookingStatus } from "@/features/bookings/queries";
import { effectiveStatus } from "@/features/bookings/permissions";
import { formatAppointment } from "@/features/bookings/time";
import { isRealDate } from "@/features/schedules/logic";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label, Select } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatRupiah } from "@/lib/format";

export const metadata: Metadata = { title: "Booking" };

const STATUSES: [BookingStatus, string][] = [
  ["PENDING_PAYMENT", "Menunggu pembayaran"], ["CONFIRMED", "Terkonfirmasi"], ["CHECKED_IN", "Check-in"],
  ["IN_PROGRESS", "Berlangsung"], ["COMPLETED", "Selesai"], ["CANCELLED", "Dibatalkan"], ["NO_SHOW", "Tidak hadir"], ["EXPIRED", "Kedaluwarsa"],
];
const UUID = /^[0-9a-f-]{36}$/i;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function AdminBookingsPage({ searchParams }: PageProps<"/admin/bookings">) {
  await connection();
  const sp = await searchParams;
  // Filter dari URL divalidasi; nilai tidak valid diabaikan.
  const filters = {
    q: one(sp.q).slice(0, 80),
    status: STATUSES.some(([s]) => s === one(sp.status)) ? (one(sp.status) as BookingStatus) : undefined,
    doctorId: UUID.test(one(sp.dokter)) ? one(sp.dokter) : undefined,
    serviceId: UUID.test(one(sp.layanan)) ? one(sp.layanan) : undefined,
    from: isRealDate(one(sp.dari)) ? one(sp.dari) : undefined,
    to: isRealDate(one(sp.sampai)) ? one(sp.sampai) : undefined,
    page: Math.max(1, Math.min(10_000, Number.parseInt(one(sp.hal), 10) || 1)),
  };
  const [{ rows, total }, options] = await Promise.all([listBookingsForStaff(filters), listFilterOptions()]);
  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    for (const k of ["q", "status", "dokter", "layanan", "dari", "sampai"]) if (one(sp[k])) params.set(k, one(sp[k]));
    params.set("hal", String(p));
    return `/admin/bookings?${params}`;
  };
  const now = new Date();

  return (
    <div className="space-y-6">
      <PageHeader title="Booking" description="Semua waktu dalam WIB." />
      <Card>
        <CardContent>
          <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="search">
            <div className="space-y-1.5 lg:col-span-2">
              <Label htmlFor="q">Cari</Label>
              <Input id="q" name="q" defaultValue={filters.q} placeholder="Kode booking (SK…), no. pasien (P…), atau nama pasien" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="status">Status</Label>
              <Select id="status" name="status" defaultValue={filters.status ?? ""}>
                <option value="">Semua</option>
                {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dokter">Dokter</Label>
              <Select id="dokter" name="dokter" defaultValue={filters.doctorId ?? ""}>
                <option value="">Semua</option>
                {options.doctors.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="layanan">Layanan</Label>
              <Select id="layanan" name="layanan" defaultValue={filters.serviceId ?? ""}>
                <option value="">Semua</option>
                {options.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dari">Dari tanggal</Label>
              <Input id="dari" name="dari" type="date" defaultValue={filters.from} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sampai">Sampai tanggal</Label>
              <Input id="sampai" name="sampai" type="date" defaultValue={filters.to} />
            </div>
            <div className="flex items-end gap-2">
              <button type="submit" className={buttonVariants()}>Terapkan</button>
              <Link href="/admin/bookings" className={buttonVariants({ variant: "ghost" })}>Reset</Link>
            </div>
          </form>
        </CardContent>
      </Card>

      {rows.length === 0 ? (
        <EmptyState icon={CalendarDays} title="Tidak ada booking" description="Ubah filter untuk melihat booking lain." />
      ) : (
        <>
          <Table>
            <THead><TR><TH>Kode</TH><TH>Waktu</TH><TH>Pasien</TH><TH>Layanan / Dokter</TH><TH>Tarif</TH><TH>Status</TH></TR></THead>
            <TBody>
              {rows.map((b) => (
                <TR key={b.id}>
                  <TD><Link href={`/admin/bookings/${b.id}`} className="font-mono font-semibold text-primary hover:underline">{b.booking_code}</Link></TD>
                  <TD className="whitespace-nowrap">{formatAppointment(b.appointment_start)}</TD>
                  <TD>{b.patients.full_name}<span className="block text-xs text-muted">{b.patients.patient_code}</span></TD>
                  <TD>{b.services?.name}<span className="block text-xs text-muted">{b.doctors?.full_name}</span></TD>
                  <TD>{formatRupiah(b.price_snapshot)}</TD>
                  <TD><StatusBadge kind="booking" status={effectiveStatus(b.status, null, now)} /></TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <nav aria-label="Halaman" className="flex items-center justify-between text-sm">
            <span className="text-muted">{total} booking · halaman {filters.page} dari {pages}</span>
            <span className="flex gap-2">
              {filters.page > 1 ? <Link href={pageHref(filters.page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Sebelumnya</Link> : null}
              {filters.page < pages ? <Link href={pageHref(filters.page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Berikutnya</Link> : null}
            </span>
          </nav>
        </>
      )}
    </div>
  );
}
