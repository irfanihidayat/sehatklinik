"use client";

import { useState, useTransition } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { CreditCard } from "lucide-react";
import { startPayment } from "@/features/payments/actions";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type SnapCallbacks = { onSuccess?: () => void; onPending?: () => void; onError?: () => void; onClose?: () => void };
declare global {
  interface Window { snap?: { pay: (token: string, options: SnapCallbacks) => void } }
}

/**
 * Membuka Snap Midtrans. Callback onSuccess/onPending HANYA mengarahkan ke halaman detail untuk
 * pengecekan status di server — tidak pernah dianggap bukti pembayaran.
 */
export function PayButton({ bookingId, snapJsUrl, clientKey, label }: {
  bookingId: string;
  snapJsUrl: string;
  clientKey: string;
  label: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const backToDetail = () => router.replace(`/patient/bookings/${bookingId}?bayar=selesai`);

  const pay = () =>
    startTransition(async () => {
      setMessage(null);
      const r = await startPayment(bookingId);
      if (!r.ok) { setMessage(r.message); return; }
      setFallbackUrl(r.redirectUrl);
      if (!window.snap) { window.location.assign(r.redirectUrl); return; }
      window.snap.pay(r.token, {
        onSuccess: backToDetail,
        onPending: backToDetail,
        onError: () => setMessage("Pembayaran gagal diproses. Silakan coba lagi atau gunakan metode lain."),
        onClose: () => setMessage("Jendela pembayaran ditutup sebelum selesai. Anda dapat melanjutkan pembayaran sebelum batas waktu."),
      });
    });

  return (
    <div className="space-y-3">
      <Script src={snapJsUrl} data-client-key={clientKey} strategy="afterInteractive" />
      <Button size="lg" onClick={pay} disabled={pending} aria-busy={pending}>
        <CreditCard className="h-5 w-5" aria-hidden />
        {pending ? "Menyiapkan pembayaran…" : label}
      </Button>
      {message ? <Alert tone="warning">{message}</Alert> : null}
      {fallbackUrl && message ? (
        <p className="text-sm"><a href={fallbackUrl} className="font-semibold text-primary hover:underline">Buka halaman pembayaran di tab ini</a></p>
      ) : null}
    </div>
  );
}
