import type { Metadata } from "next";
import { connection } from "next/server";
import { CalendarDays } from "lucide-react";
import { listDoctorAppointments } from "@/features/bookings/queries";
import { clinicDateOf, formatClinicDate } from "@/features/bookings/time";
import { todayInClinic } from "@/features/schedules/logic";
import { BookingList } from "@/components/booking/booking-list";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Appointment" };

export default async function DoctorPage() {
  await connection();
  const today = todayInClinic();
  const rows = await listDoctorAppointments(today);
  const byDate = Map.groupBy(rows, (r) => clinicDateOf(r.appointment_start));
  const now = new Date();
  return (
    <div className="space-y-6">
      <PageHeader title="Appointment" description="Appointment Anda mulai hari ini (WIB). Hanya appointment milik Anda yang ditampilkan." />
      {rows.length === 0 ? <EmptyState icon={CalendarDays} title="Belum ada appointment" /> : null}
      {[...byDate].map(([date, list]) => (
        <section key={date} className="space-y-2">
          <h2 className="font-semibold">{date === today ? "Hari ini · " : ""}{formatClinicDate(date)}</h2>
          <BookingList
            rows={list.map((r) => ({ ...r, expires_at: null, person: r.patients?.full_name }))}
            hrefBase="/doctor/appointments"
            now={now}
          />
        </section>
      ))}
    </div>
  );
}
