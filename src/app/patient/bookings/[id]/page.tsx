import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { idSchema } from "@/features/catalog/schemas";
import { BackLink } from "@/components/admin/back-link";
import { BookingDetailView } from "@/components/booking/booking-detail-view";
import { Alert } from "@/components/ui/alert";

export const metadata: Metadata = { title: "Detail booking" };

export default async function PatientBookingPage({ params, searchParams }: PageProps<"/patient/bookings/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!idSchema.safeParse(id).success) notFound();
  return (
    <div className="space-y-4">
      <BackLink href="/patient/bookings" label="Booking Saya" />
      {sp.bayar === "selesai" ? <Alert tone="info">Status pembayaran diperiksa langsung ke Midtrans; halaman ini diperbarui setelah pembayaran terverifikasi.</Alert> : null}
      {sp.baru ? <Alert tone="success" title="Booking berhasil dibuat">Simpan kode booking Anda. Status akan diperbarui otomatis.</Alert> : null}
      <BookingDetailView id={id} returnedFromPayment={sp.bayar === "selesai"} />
    </div>
  );
}
