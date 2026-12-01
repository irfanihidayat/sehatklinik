import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { CalendarPlus } from "lucide-react";
import { listMyBookings } from "@/features/bookings/queries";
import { effectiveStatus } from "@/features/bookings/permissions";
import { getSessionProfile } from "@/lib/auth/session";
import { BookingList } from "@/components/booking/booking-list";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Portal Pasien" };

export default async function PatientHomePage() {
  await connection();
  const [profile, bookings] = await Promise.all([getSessionProfile(), listMyBookings()]);
  const now = new Date();
  const upcoming = bookings
    .filter((b) => ["PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"].includes(effectiveStatus(b.status, b.expires_at, now)))
    .sort((a, b) => a.appointment_start.localeCompare(b.appointment_start));

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Halo, ${profile?.fullName.split(" ")[0] || "Pasien"}`}
        description="Kelola booking Anda."
        actions={<Link href="/booking" className={buttonVariants()}>Buat booking</Link>}
      />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Booking mendatang</h2>
        {upcoming.length ? (
          <BookingList rows={upcoming.map((b) => ({ ...b, person: b.doctors?.full_name }))} hrefBase="/patient/bookings" now={now} />
        ) : (
          <EmptyState icon={CalendarPlus} title="Belum ada booking mendatang" action={<Link href="/booking" className={buttonVariants()}>Buat booking</Link>} />
        )}
      </section>
      {bookings.length > upcoming.length ? (
        <Link href="/patient/bookings" className="inline-block text-sm font-semibold text-primary hover:underline">Lihat riwayat booking →</Link>
      ) : null}
    </div>
  );
}
