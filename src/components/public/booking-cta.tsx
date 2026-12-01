import Link from "next/link";
import { getBookingRules } from "@/features/bookings/rules";
import { Button, buttonVariants } from "@/components/ui/button";

/** CTA booking; nonaktif dengan penjelasan bila admin menutup booking online. */
export async function BookingCta({ size = "lg", className, serviceSlug }: {
  size?: "md" | "lg";
  className?: string;
  serviceSlug?: string;
}) {
  const { bookingEnabled } = await getBookingRules();
  if (!bookingEnabled) {
    return (
      <div className={className}>
        <Button size={size} disabled aria-describedby="booking-cta-note">Booking Sekarang</Button>
        <p id="booking-cta-note" className="mt-2 text-sm text-muted">Booking online sedang ditutup.</p>
      </div>
    );
  }
  const href = serviceSlug ? `/booking?layanan=${encodeURIComponent(serviceSlug)}` : "/booking";
  return (
    <div className={className}>
      <Link href={href} className={buttonVariants({ size })}>Booking Sekarang</Link>
    </div>
  );
}
