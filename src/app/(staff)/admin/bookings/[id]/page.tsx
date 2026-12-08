import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { idSchema } from "@/features/catalog/schemas";
import { BackLink } from "@/components/admin/back-link";
import { BookingDetailView } from "@/components/booking/booking-detail-view";

export const metadata: Metadata = { title: "Detail booking" };

export default async function AdminBookingPage({ params }: PageProps<"/admin/bookings/[id]">) {
  await requireRole(["ADMIN", "RECEPTIONIST"]);
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  return (
    <div className="space-y-4">
      <BackLink href="/admin/bookings" label="Booking" />
      <BookingDetailView id={id} />
    </div>
  );
}
