import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { CalendarDays } from "lucide-react";
import { listMyBookings } from "@/features/bookings/queries";
import { BookingList } from "@/components/booking/booking-list";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Booking Saya" };

export default async function MyBookingsPage() {
  await connection();
  const bookings = await listMyBookings();
  return (
    <div className="space-y-6">
      <PageHeader title="Booking Saya" description="Riwayat dan status booking Anda." actions={<Link href="/booking" className={buttonVariants()}>Buat booking</Link>} />
      {bookings.length ? (
        <BookingList rows={bookings.map((b) => ({ ...b, person: b.doctors?.full_name }))} hrefBase="/patient/bookings" now={new Date()} />
      ) : (
        <EmptyState icon={CalendarDays} title="Belum ada booking" />
      )}
    </div>
  );
}
