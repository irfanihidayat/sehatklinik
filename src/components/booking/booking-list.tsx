import Link from "@/components/i18n/link";
import { ChevronRight } from "lucide-react";
import { effectiveStatus, type Status } from "@/features/bookings/permissions";
import { formatAppointment } from "@/features/bookings/time";
import { StatusBadge } from "@/components/ui/status-badge";
import { getI18n } from "@/i18n/server";

type Row = {
  id: string;
  booking_code: string;
  status: Status;
  appointment_start: string;
  expires_at: string | null;
  services: { name: string } | null;
  /** Nama yang ditampilkan di samping waktu: dokter (untuk pasien) atau pasien (untuk dokter). */
  person: string | null | undefined;
};

/** Daftar booking berbentuk kartu (mobile-friendly). */
export async function BookingList({ rows, hrefBase, now }: { rows: Row[]; hrefBase: string; now: Date }) {
  const { locale } = await getI18n();
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
      {rows.map((b) => (
        <li key={b.id}>
          <Link href={`${hrefBase}/${b.id}`} className="flex items-center gap-3 p-4 hover:bg-mint/50 focus-visible:bg-mint focus-visible:outline-none">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{b.services?.name}</span>
                <StatusBadge kind="booking" status={effectiveStatus(b.status, b.expires_at, now)} />
              </div>
              <p className="text-sm text-muted">{formatAppointment(b.appointment_start, locale)}{b.person ? ` · ${b.person}` : ""}</p>
              <p className="font-mono text-xs text-muted">{b.booking_code}</p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
