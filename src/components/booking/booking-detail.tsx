import { CheckCircle2, Circle } from "lucide-react";
import type { BookingDetail } from "@/features/bookings/queries";
import type { Status } from "@/features/bookings/permissions";
import { formatAppointment, clinicTimeOf } from "@/features/bookings/time";
import { StatusBadge } from "@/components/ui/status-badge";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { getI18n } from "@/i18n/server";


export async function BookingSummary({ booking, status, showPatient }: {
  booking: BookingDetail;
  status: Status;
  showPatient: boolean;
}) {
  const { locale, t } = await getI18n();
  const d = t.detail;
  return (
    <Card>
      <CardContent className="@container space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs text-muted">{d.code}</p>
            <p className="font-mono text-lg font-bold tracking-wide">{booking.booking_code}</p>
          </div>
          <StatusBadge kind="booking" status={status} />
        </div>
        <dl className="grid gap-3 text-sm @md:grid-cols-2">
          <div><dt className="text-muted">{d.service}</dt><dd className="font-semibold">{booking.services?.name} ({t.common.minutes(booking.services?.duration_minutes ?? 0)})</dd></div>
          <div><dt className="text-muted">{d.doctor}</dt><dd className="font-semibold">{booking.doctors?.full_name}</dd></div>
          <div className="@md:col-span-2"><dt className="text-muted">{d.time}</dt><dd className="font-semibold">{formatAppointment(booking.appointment_start, locale)}–{clinicTimeOf(booking.appointment_end, locale)} WIB</dd></div>
          {showPatient && booking.patients ? (
            <>
              <div><dt className="text-muted">{d.patient}</dt><dd className="font-semibold">{booking.patients.full_name} <span className="font-normal text-muted">({booking.patients.patient_code})</span></dd></div>
              <div><dt className="text-muted">{d.contact}</dt><dd className="font-semibold">{booking.patients.phone}</dd></div>
            </>
          ) : null}
          {booking.notes ? <div className="@md:col-span-2"><dt className="text-muted">{d.notes}</dt><dd className="whitespace-pre-line">{booking.notes}</dd></div> : null}
        </dl>
      </CardContent>
    </Card>
  );
}

export async function PaymentSummary({ booking, status, children, showGatewayRef }: {
  booking: BookingDetail;
  status: Status;
  children?: React.ReactNode;
  showGatewayRef?: boolean;
}) {
  const { locale, t } = await getI18n();
  const d = t.detail;
  const payment = booking.payments.at(-1);
  const online = payment && payment.payment_type !== "ONSITE";
  return (
    <Card>
      <CardContent className="space-y-3">
        <p className="font-semibold">{d.payment}</p>
        <dl className="grid gap-3 text-sm @md:grid-cols-3">
          <div><dt className="text-muted">{d.servicePrice}</dt><dd className="font-semibold">{formatRupiah(booking.price_snapshot)}</dd></div>
          {payment ? (
            <>
              <div><dt className="text-muted">{d.paymentType[payment.payment_type]}</dt><dd className="font-semibold">{formatRupiah(payment.amount)}</dd></div>
              <div><dt className="text-muted">{d.status}</dt><dd><StatusBadge kind="payment" status={payment.status} /></dd></div>
            </>
          ) : null}
          {payment && Number(payment.refunded_amount) > 0 ? (
            <div><dt className="text-muted">{d.refunded}</dt><dd className="font-semibold">{formatRupiah(payment.refunded_amount)}</dd></div>
          ) : null}
          {payment?.paid_at ? <div><dt className="text-muted">{d.paidAt}</dt><dd>{formatDateTime(payment.paid_at, locale)} WIB</dd></div> : null}
          {showGatewayRef && payment && online ? (
            <div className="@md:col-span-2"><dt className="text-muted">{d.gatewayRef}</dt><dd className="break-all font-mono text-xs">{payment.gateway_order_id}{payment.gateway_transaction_id ? ` · ${payment.gateway_transaction_id}` : ""}{payment.gateway_status ? ` · ${payment.gateway_status}` : ""}</dd></div>
          ) : null}
        </dl>
        {showGatewayRef && payment?.needs_attention ? (
          <Alert tone="danger" title={d.attentionTitle}>{d.attentionDesc}</Alert>
        ) : null}
        {payment?.refund_note && showGatewayRef ? <p className="whitespace-pre-line text-xs text-muted">{payment.refund_note}</p> : null}
        {status === "PENDING_PAYMENT" && online ? (
          <Alert tone="warning" title={d.waitingTitle}>
            {d.waitingDesc}
            {booking.expires_at ? <> {d.deadline} <strong>{formatDateTime(booking.expires_at, locale)} WIB</strong>.</> : null}
          </Alert>
        ) : null}
        {payment?.payment_type === "ONSITE" && status === "CONFIRMED" ? (
          <p className="text-sm text-muted">{d.payAtClinic}</p>
        ) : null}
        {children}
      </CardContent>
    </Card>
  );
}

export async function StatusTimeline({ history }: { history: BookingDetail["booking_status_history"] }) {
  const { locale, t } = await getI18n();
  return (
    <Card>
      <CardContent className="space-y-3">
        <p className="font-semibold">{t.detail.history}</p>
        <ol className="space-y-4">
          {history.map((h, i) => {
            const last = i === history.length - 1;
            const Icon = last ? CheckCircle2 : Circle;
            const rescheduled = h.from_status === h.to_status;
            return (
              <li key={h.id} className="flex gap-3">
                <Icon className={last ? "mt-0.5 h-5 w-5 shrink-0 text-primary" : "mt-0.5 h-5 w-5 shrink-0 text-muted"} aria-hidden />
                <div className="text-sm">
                  <p className="font-semibold">{rescheduled ? t.detail.rescheduled : t.detail.statusLabel[h.to_status]}</p>
                  <p className="text-muted">{formatDateTime(h.created_at, locale)} WIB</p>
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
