"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { syncBookingPayment } from "@/features/payments/actions";
import { useI18n } from "@/i18n/client";

/**
 * Setelah kembali dari Midtrans: minta server memeriksa status ke Get Status API.
 * Status di layar hanya berubah bila server memverifikasinya.
 */
export function PaymentSync({ bookingId, poll }: { bookingId: string; poll: boolean }) {
  const [checking, setChecking] = useState(true);
  const { t } = useI18n();
  const attempts = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      attempts.current += 1;
      const { changed } = await syncBookingPayment(bookingId).catch(() => ({ changed: false }));
      if (cancelled) return;
      // Polling singkat (maks ~1 menit) hanya setelah pasien kembali dari halaman pembayaran.
      if (!changed && poll && attempts.current < 6) timer = setTimeout(run, 10_000);
      else setChecking(false);
    };
    void run();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [bookingId, poll]);

  return checking ? (
    <p role="status" className="flex items-center gap-2 text-sm text-muted">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {t.pay.checking}
    </p>
  ) : null;
}
