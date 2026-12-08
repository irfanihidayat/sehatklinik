import Link from "@/components/i18n/link";
import { getI18n } from "@/i18n/server";
import { ArrowRight } from "lucide-react";
import { getBookingRules } from "@/features/bookings/rules";
import { Button, buttonVariants } from "@/components/ui/button";

/** CTA booking; nonaktif dengan penjelasan bila admin menutup booking online. */
export async function BookingCta({ size = "lg", className, serviceSlug }: {
  size?: "md" | "lg";
  className?: string;
  serviceSlug?: string;
}) {
  const [{ bookingEnabled }, { t }] = await Promise.all([getBookingRules(), getI18n()]);
  if (!bookingEnabled) {
    return (
      <div className={className}>
        <Button size={size} className="rounded-full" disabled aria-describedby="booking-cta-note">{t.common.bookNow}</Button>
        <p id="booking-cta-note" className="mt-2 text-sm text-muted">{t.common.bookingClosed}</p>
      </div>
    );
  }
  const href = serviceSlug ? `/booking?layanan=${encodeURIComponent(serviceSlug)}` : "/booking";
  return (
    <div className={className}>
      <Link href={href} className={buttonVariants({ size, className: "w-full rounded-full px-7 shadow-sm sm:w-auto" })}>
        {t.common.bookNow} <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
    </div>
  );
}
