import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { idSchema } from "@/features/catalog/schemas";
import { BackLink } from "@/components/admin/back-link";
import { BookingDetailView } from "@/components/booking/booking-detail-view";
import { Alert } from "@/components/ui/alert";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.patient.detailTitle };
}

export default async function PatientBookingPage({ params, searchParams }: PageProps<"/[lang]/patient/bookings/[id]">) {
  const [{ id }, sp, { t }] = await Promise.all([params, searchParams, getI18n()]);
  if (!idSchema.safeParse(id).success) notFound();
  return (
    <div className="space-y-4">
      <BackLink href="/patient/bookings" label={t.patient.myBookings} />
      {sp.bayar === "selesai" ? <Alert tone="info">{t.patient.paymentChecked}</Alert> : null}
      {sp.baru ? <Alert tone="success" title={t.patient.createdTitle}>{t.patient.createdDesc}</Alert> : null}
      <BookingDetailView id={id} returnedFromPayment={sp.bayar === "selesai"} />
    </div>
  );
}
