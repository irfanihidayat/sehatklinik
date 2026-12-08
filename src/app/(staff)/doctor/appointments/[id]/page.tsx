import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { idSchema } from "@/features/catalog/schemas";
import { BackLink } from "@/components/admin/back-link";
import { BookingDetailView } from "@/components/booking/booking-detail-view";

export const metadata: Metadata = { title: "Detail appointment" };

export default async function DoctorAppointmentPage({ params }: PageProps<"/doctor/appointments/[id]">) {
  await requireRole(["DOCTOR"]);
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  return (
    <div className="space-y-4">
      <BackLink href="/doctor" label="Appointment" />
      <BookingDetailView id={id} />
    </div>
  );
}
