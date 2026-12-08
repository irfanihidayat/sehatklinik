import type { Metadata } from "next";
import Link from "@/components/i18n/link";
import { connection } from "next/server";
import { CalendarPlus } from "lucide-react";
import { listMyBookings } from "@/features/bookings/queries";
import { effectiveStatus } from "@/features/bookings/permissions";
import { getSessionProfile } from "@/lib/auth/session";
import { BookingList } from "@/components/booking/booking-list";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.patient.portal };
}

export default async function PatientHomePage() {
  await connection();
  const [profile, bookings, { t }] = await Promise.all([getSessionProfile(), listMyBookings(), getI18n()]);
  const now = new Date();
  const upcoming = bookings
    .filter((b) => ["PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"].includes(effectiveStatus(b.status, b.expires_at, now)))
    .sort((a, b) => a.appointment_start.localeCompare(b.appointment_start));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.patient.hello(profile?.fullName.split(" ")[0] || t.patient.patient)}
        description={t.patient.manage}
        actions={<Link href="/booking" className={buttonVariants()}>{t.patient.newBooking}</Link>}
      />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t.patient.upcoming}</h2>
        {upcoming.length ? (
          <BookingList rows={upcoming.map((b) => ({ ...b, person: b.doctors?.full_name }))} hrefBase="/patient/bookings" now={now} />
        ) : (
          <EmptyState icon={CalendarPlus} title={t.patient.noUpcoming} action={<Link href="/booking" className={buttonVariants()}>{t.patient.newBooking}</Link>} />
        )}
      </section>
      {bookings.length > upcoming.length ? (
        <Link href="/patient/bookings" className="inline-block text-sm font-semibold text-primary hover:underline">{t.patient.history}</Link>
      ) : null}
    </div>
  );
}
