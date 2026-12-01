import { Button } from "@/components/ui/button";

/** CTA booking. Nonaktif dengan penjelasan sampai booking engine (Fase 5) tersedia. */
export function BookingCta({ size = "lg", className }: { size?: "md" | "lg"; className?: string }) {
  return (
    <div className={className}>
      <Button size={size} disabled aria-describedby="booking-cta-note">Booking Sekarang</Button>
      <p id="booking-cta-note" className="mt-2 text-sm text-muted">Booking online belum dibuka.</p>
    </div>
  );
}
