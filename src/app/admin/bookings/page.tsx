import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { CalendarDays, ChevronLeft, ChevronRight, Filter, RotateCcw } from "lucide-react";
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
import { DataView } from "@/components/admin/data-view";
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
              <button type="submit" className={buttonVariants()}><Filter className="h-4 w-4" aria-hidden /> Terapkan</button>
              <Link prefetch={false} href="/admin/bookings" className={buttonVariants({ variant: "ghost" })}><RotateCcw className="h-4 w-4" aria-hidden /> Reset</Link>
            </div>
          </form>
        </CardContent>
      </Card>

      {rows.length === 0 ? (
        <EmptyState icon={CalendarDays} title="Tidak ada booking" description="Ubah filter untuk melihat booking lain." />
      ) : (
        <>
          <DataView
            storageKey="admin-bookings"
            columns={[
              { key: "code", label: "Kode", hideInCard: true },
              { key: "time", label: "Waktu", className: "whitespace-nowrap" },
              { key: "patient", label: "Pasien" },
              { key: "service", label: "Layanan / Dokter" },
              { key: "price", label: "Tarif" },
              { key: "status", label: "Status" },
            ]}
            rows={rows.map((b) => {
              const status = effectiveStatus(b.status, null, now);
              const code = <Link prefetch={false} href={`/admin/bookings/${b.id}`} className="font-mono font-semibold text-primary hover:underline">{b.booking_code}</Link>;
              return {
                id: b.id,
                label: b.booking_code,
                title: code,
                cells: {
                  code,
                  time: formatAppointment(b.appointment_start),
                  patient: <>{b.patients.full_name}<span className="block text-xs text-muted">{b.patients.patient_code}</span></>,
                  service: <>{b.services?.name}<span className="block text-xs text-muted">{b.doctors?.full_name}</span></>,
                  price: formatRupiah(b.price_snapshot),
                  status: <StatusBadge kind="booking" status={status} />,
                },
                csv: {
                  Kode: b.booking_code,
                  Waktu: formatAppointment(b.appointment_start),
                  Pasien: b.patients.full_name,
                  "No. pasien": b.patients.patient_code,
                  Layanan: b.services?.name ?? "",
                  Dokter: b.doctors?.full_name ?? "",
                  Tarif: String(b.price_snapshot),
                  Status: status,
                },
              };
            })}
          />
          <nav aria-label="Halaman" className="flex items-center justify-between text-sm">
            <span className="text-muted">{total} booking · halaman {filters.page} dari {pages}</span>
            <span className="flex gap-2">
              {filters.page > 1 ? <Link prefetch={false} href={pageHref(filters.page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}><ChevronLeft className="h-4 w-4" aria-hidden /> Sebelumnya</Link> : null}
              {filters.page < pages ? <Link prefetch={false} href={pageHref(filters.page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Berikutnya <ChevronRight className="h-4 w-4" aria-hidden /></Link> : null}
            </span>
          </nav>
        </>
      )}
    </div>
  );
}
