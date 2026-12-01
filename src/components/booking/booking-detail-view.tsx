import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getSessionProfile } from "@/lib/auth/session";
import { getBookingDetail } from "@/features/bookings/queries";
import { getBookingRules } from "@/features/bookings/rules";
import { allowedActions } from "@/features/bookings/permissions";
import { clinicDateOf } from "@/features/bookings/time";
import { todayInClinic } from "@/features/schedules/logic";
import { createClient } from "@/lib/supabase/server";
import { BookingActions } from "./booking-actions";
import { BookingSummary, PaymentSummary, StatusTimeline } from "./booking-detail";
import { PayButton } from "@/components/payment/pay-button";
import { PaymentSync } from "@/components/payment/payment-sync";
import { RefundForm } from "@/components/payment/refund-form";
import { ActionButton } from "@/components/forms/confirm-action";
import { recordOnsitePayment } from "@/features/payments/actions";
import { midtransConfig, snapJsUrl } from "@/server/integrations/payment/midtrans";
import { formatDateTime, formatRupiah } from "@/lib/format";

/** Detail booking untuk semua role. Data dibatasi RLS; tombol dibatasi aturan + role (dan divalidasi ulang di SQL). */
export async function BookingDetailView({ id, returnedFromPayment = false }: { id: string; returnedFromPayment?: boolean }) {
  await connection();
  const [profile, booking, rules] = await Promise.all([getSessionProfile(), getBookingDetail(id), getBookingRules()]);
  if (!profile || !booking) notFound();

  let isAssignedDoctor = false;
  if (profile.role === "DOCTOR") {
    const supabase = await createClient();
    const { data } = await supabase.from("doctors").select("id").eq("profile_id", profile.id).maybeSingle();
    isAssignedDoctor = data?.id === booking.doctor_id;
  }

  const now = new Date();
  const today = todayInClinic(now);
  const actions = allowedActions(
    profile.role,
    {
      status: booking.status,
      appointmentStart: booking.appointment_start,
      expiresAt: booking.expires_at,
      rescheduleCount: booking.reschedule_count,
      appointmentDate: clinicDateOf(booking.appointment_start),
      today,
      isAssignedDoctor,
    },
    rules,
    now,
  );
  const paid = booking.payments.some((p) => p.status === "PAID");
  const latest = booking.payments.at(-1);
  const onlinePending = actions.status === "PENDING_PAYMENT" && latest && latest.gateway === "midtrans";
  const staff = profile.role === "ADMIN" || profile.role === "RECEPTIONIST";

  // Konfigurasi dibaca di luar JSX; bila belum lengkap, tombol bayar tidak ditampilkan.
  let mt: ReturnType<typeof midtransConfig> | null = null;
  try { mt = midtransConfig(); } catch { mt = null; }
  const payButton = onlinePending && profile.role === "PATIENT" && mt ? (
    <PayButton
      bookingId={booking.id}
      snapJsUrl={snapJsUrl(mt.isProduction)}
      clientKey={mt.clientKey}
      label={latest.status === "PENDING" ? "Lanjutkan pembayaran" : "Bayar sekarang"}
    />
  ) : null;

  // Log event gateway hanya untuk ADMIN (RLS payment_events).
  let events: { created_at: string; event_type: string; processing_result: string | null; signature_valid: boolean }[] = [];
  if (profile.role === "ADMIN" && latest) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("payment_events")
      .select("created_at, event_type, processing_result, signature_valid")
      .in("payment_id", booking.payments.map((p) => p.id))
      .order("created_at", { ascending: false })
      .limit(20);
    events = data ?? [];
  }
  const refundable = latest && (latest.status === "PAID" || latest.status === "PARTIALLY_REFUNDED")
    ? Number(latest.amount) - Number(latest.refunded_amount) : 0;

  return (
    <div className="space-y-4">
      <BookingSummary booking={booking} status={actions.status} showPatient={profile.role !== "PATIENT"} />
      <BookingActions
        booking={{ id: booking.id, doctorId: booking.doctor_id, serviceId: booking.service_id, start: booking.appointment_start }}
        canCancel={actions.canCancel}
        canReschedule={actions.canReschedule}
        transitions={actions.transitions}
        today={today}
        maxAdvanceDays={rules.maxAdvanceDays}
        cancelNote={paid ? "Pembayaran sudah diterima. Refund mengikuti kebijakan klinik dan diproses terpisah." : undefined}
      />
      <PaymentSummary booking={booking} status={actions.status} showGatewayRef={staff}>
        {onlinePending || returnedFromPayment ? <PaymentSync bookingId={booking.id} poll={returnedFromPayment} /> : null}
        {payButton}
        {staff && latest?.payment_type === "ONSITE" && ["CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED"].includes(actions.status) ? (
          <ActionButton
            action={recordOnsitePayment}
            fields={{ paymentId: latest.id }}
            done={latest.status !== "UNPAID"}
            variant="primary"
            size="md"
            showSuccess
            confirm={{ title: "Catat lunas di klinik?", description: `Pastikan pasien sudah membayar ${formatRupiah(latest.amount)} di kasir.`, confirmLabel: "Catat lunas", destructive: false }}
          >
            Catat lunas di klinik
          </ActionButton>
        ) : null}
        {profile.role === "ADMIN" && latest && refundable > 0 ? <RefundForm paymentId={latest.id} remaining={refundable} /> : null}
        {events.length ? (
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">Log event gateway ({events.length})</summary>
            <ul className="mt-2 space-y-1 font-mono text-xs text-muted">
              {events.map((e, i) => (
                <li key={i}>{formatDateTime(e.created_at)} · {e.event_type} · {e.processing_result ?? "-"}{e.signature_valid ? "" : " · signature TIDAK valid"}</li>
              ))}
            </ul>
          </details>
        ) : null}
      </PaymentSummary>
      <StatusTimeline history={booking.booking_status_history} />
    </div>
  );
}
