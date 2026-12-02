import { CheckCircle2, Circle } from "lucide-react";
import type { BookingDetail } from "@/features/bookings/queries";
import type { Status } from "@/features/bookings/permissions";
import { formatAppointment, clinicTimeOf } from "@/features/bookings/time";
import { StatusBadge } from "@/components/ui/status-badge";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTime, formatRupiah } from "@/lib/format";

const STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Menunggu pembayaran",
  CONFIRMED: "Terkonfirmasi",
  CHECKED_IN: "Check-in",
  IN_PROGRESS: "Sedang dilayani",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
  NO_SHOW: "Tidak hadir",
  EXPIRED: "Kedaluwarsa",
};
const PAYMENT_TYPE: Record<string, string> = { FULL: "Bayar penuh", DEPOSIT: "DP", ONSITE: "Bayar di klinik" };

export function BookingSummary({ booking, status, showPatient }: {
  booking: BookingDetail;
  status: Status;
  showPatient: boolean;
}) {
  return (
    <Card>
      <CardContent className="@container space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs text-muted">Kode booking</p>
            <p className="font-mono text-lg font-bold tracking-wide">{booking.booking_code}</p>
          </div>
          <StatusBadge kind="booking" status={status} />
        </div>
        <dl className="grid gap-3 text-sm @md:grid-cols-2">
          <div><dt className="text-muted">Layanan</dt><dd className="font-semibold">{booking.services?.name} ({booking.services?.duration_minutes} menit)</dd></div>
          <div><dt className="text-muted">Dokter</dt><dd className="font-semibold">{booking.doctors?.full_name}</dd></div>
          <div className="@md:col-span-2"><dt className="text-muted">Waktu</dt><dd className="font-semibold">{formatAppointment(booking.appointment_start)}–{clinicTimeOf(booking.appointment_end)} WIB</dd></div>
          {showPatient && booking.patients ? (
            <>
              <div><dt className="text-muted">Pasien</dt><dd className="font-semibold">{booking.patients.full_name} <span className="font-normal text-muted">({booking.patients.patient_code})</span></dd></div>
              <div><dt className="text-muted">Kontak</dt><dd className="font-semibold">{booking.patients.phone}</dd></div>
            </>
          ) : null}
          {booking.notes ? <div className="@md:col-span-2"><dt className="text-muted">Catatan</dt><dd className="whitespace-pre-line">{booking.notes}</dd></div> : null}
        </dl>
      </CardContent>
    </Card>
  );
}

export function PaymentSummary({ booking, status, children, showGatewayRef }: {
  booking: BookingDetail;
  status: Status;
  children?: React.ReactNode;
  showGatewayRef?: boolean;
}) {
  const payment = booking.payments.at(-1);
  const online = payment && payment.payment_type !== "ONSITE";
  return (
    <Card>
      <CardContent className="space-y-3">
        <p className="font-semibold">Pembayaran</p>
        <dl className="grid gap-3 text-sm @md:grid-cols-3">
          <div><dt className="text-muted">Tarif layanan</dt><dd className="font-semibold">{formatRupiah(booking.price_snapshot)}</dd></div>
          {payment ? (
            <>
              <div><dt className="text-muted">{PAYMENT_TYPE[payment.payment_type]}</dt><dd className="font-semibold">{formatRupiah(payment.amount)}</dd></div>
              <div><dt className="text-muted">Status</dt><dd><StatusBadge kind="payment" status={payment.status} /></dd></div>
            </>
          ) : null}
          {payment && Number(payment.refunded_amount) > 0 ? (
            <div><dt className="text-muted">Sudah direfund (manual)</dt><dd className="font-semibold">{formatRupiah(payment.refunded_amount)}</dd></div>
          ) : null}
          {payment?.paid_at ? <div><dt className="text-muted">Dibayar</dt><dd>{formatDateTime(payment.paid_at)} WIB</dd></div> : null}
          {showGatewayRef && payment && online ? (
            <div className="@md:col-span-2"><dt className="text-muted">Referensi gateway</dt><dd className="break-all font-mono text-xs">{payment.gateway_order_id}{payment.gateway_transaction_id ? ` · ${payment.gateway_transaction_id}` : ""}{payment.gateway_status ? ` · ${payment.gateway_status}` : ""}</dd></div>
          ) : null}
        </dl>
        {showGatewayRef && payment?.needs_attention ? (
          <Alert tone="danger" title="Perlu tindakan">Pembayaran diterima setelah booking ditutup atau ada ketidaksesuaian data. Tindak lanjuti (mis. refund manual).</Alert>
        ) : null}
        {payment?.refund_note && showGatewayRef ? <p className="whitespace-pre-line text-xs text-muted">{payment.refund_note}</p> : null}
        {status === "PENDING_PAYMENT" && online ? (
          <Alert tone="warning" title="Menunggu pembayaran">
            Booking terkonfirmasi setelah pembayaran diterima dan diverifikasi sistem.
            {booking.expires_at ? <> Batas pembayaran: <strong>{formatDateTime(booking.expires_at)} WIB</strong>.</> : null}
          </Alert>
        ) : null}
        {payment?.payment_type === "ONSITE" && status === "CONFIRMED" ? (
          <p className="text-sm text-muted">Pembayaran dilakukan di klinik saat kunjungan.</p>
        ) : null}
        {children}
      </CardContent>
    </Card>
  );
}

export function StatusTimeline({ history }: { history: BookingDetail["booking_status_history"] }) {
  return (
    <Card>
      <CardContent className="space-y-3">
        <p className="font-semibold">Riwayat status</p>
        <ol className="space-y-4">
          {history.map((h, i) => {
            const last = i === history.length - 1;
            const Icon = last ? CheckCircle2 : Circle;
            const rescheduled = h.from_status === h.to_status;
            return (
              <li key={h.id} className="flex gap-3">
                <Icon className={last ? "mt-0.5 h-5 w-5 shrink-0 text-primary" : "mt-0.5 h-5 w-5 shrink-0 text-muted"} aria-hidden />
                <div className="text-sm">
                  <p className="font-semibold">{rescheduled ? "Dijadwalkan ulang" : STATUS_LABEL[h.to_status]}</p>
                  <p className="text-muted">{formatDateTime(h.created_at)} WIB</p>
                  {h.reason ? <p className="text-muted">{h.reason}</p> : null}
                </div>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
