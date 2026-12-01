import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { midtransConfig } from "@/server/integrations/payment/midtrans";
import { ORDER_ID_RE, verifySignature, type MidtransStatusPayload } from "@/server/integrations/payment/midtrans-core";
import { recordInvalidNotification, syncPaymentFromGateway } from "@/server/payments";
import { kickOutbox } from "@/server/notifications";

const MAX_BODY = 32 * 1024;

/**
 * POST /api/webhooks/midtrans — HTTP Notification Midtrans.
 * 1. Verifikasi signature_key (SHA512, constant-time). Tidak valid → 401 + dicatat.
 * 2. Ambil status sebenarnya dari Get Status API (tidak mempercayai isi body).
 * 3. Terapkan secara idempotent; notifikasi berulang/tidak berurutan aman.
 * Tidak memerlukan sesi browser. Dikecualikan dari proxy.ts.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (raw.length > MAX_BODY) return NextResponse.json({ error: "payload too large" }, { status: 413 });

  let payload: MidtransStatusPayload;
  try {
    payload = JSON.parse(raw) as MidtransStatusPayload;
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  let serverKey: string;
  try {
    serverKey = midtransConfig().serverKey;
  } catch {
    console.error("[webhook:midtrans] konfigurasi Midtrans belum lengkap");
    return NextResponse.json({ error: "not configured" }, { status: 503 });
  }

  if (!verifySignature(payload, serverKey)) {
    // Hanya dicatat bila order ID berformat milik kita; mencegah request acak tanpa key mengisi tabel event.
    if (typeof payload?.order_id === "string" && ORDER_ID_RE.test(payload.order_id)) {
      const hash = createHash("sha256").update(raw).digest("hex").slice(0, 32);
      await recordInvalidNotification(payload, hash).catch(() => undefined);
    }
    console.warn("[webhook:midtrans] signature tidak valid", { orderId: String(payload?.order_id ?? "").slice(0, 60) });
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  try {
    const result = await syncPaymentFromGateway(String(payload.order_id), "notification");
    if (result.startsWith("APPLIED_") || result === "PAID_BOOKING_CLOSED") kickOutbox();
    // 200 untuk semua hasil yang sudah diproses (termasuk duplikat/abaikan) agar Midtrans berhenti mengirim ulang.
    return NextResponse.json({ result });
  } catch (e) {
    // Gateway/DB sementara tidak tersedia → 503 agar Midtrans mencoba ulang.
    console.error("[webhook:midtrans] gagal memproses", { orderId: payload.order_id, error: (e as Error).message });
    return NextResponse.json({ error: "temporarily unavailable" }, { status: 503 });
  }
}
