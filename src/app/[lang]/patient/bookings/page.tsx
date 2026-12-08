import type { Metadata } from "next";
import Link from "@/components/i18n/link";
import { connection } from "next/server";
import { CalendarDays } from "lucide-react";
import { listMyBookings } from "@/features/bookings/queries";
import { BookingList } from "@/components/booking/booking-list";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.patient.myBookings };
}

export default async function MyBookingsPage() {
  await connection();
  const [bookings, { t }] = await Promise.all([listMyBookings(), getI18n()]);
  return (
    <div className="space-y-6">
      <PageHeader title={t.patient.myBookings} description={t.patient.myBookingsDesc} actions={<Link href="/booking" className={buttonVariants()}>{t.patient.newBooking}</Link>} />
      {bookings.length ? (
        <BookingList rows={bookings.map((b) => ({ ...b, person: b.doctors?.full_name }))} hrefBase="/patient/bookings" now={new Date()} />
      ) : (
        <EmptyState icon={CalendarDays} title={t.patient.noBookings} />
      )}
    </div>
  );
}
