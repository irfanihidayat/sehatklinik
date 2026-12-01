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

/** Detail booking untuk semua role. Data dibatasi RLS; tombol dibatasi aturan + role (dan divalidasi ulang di SQL). */
export async function BookingDetailView({ id }: { id: string }) {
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
      <PaymentSummary booking={booking} status={actions.status} />
      <StatusTimeline history={booking.booking_status_history} />
    </div>
  );
}
