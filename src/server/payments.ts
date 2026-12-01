import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTransactionStatus, midtransConfig } from "./integrations/payment/midtrans";
import { eventKey, ORDER_ID_RE, parseAmount, redactPayload, verifySignature, type MidtransStatusPayload } from "./integrations/payment/midtrans-core";

export type SyncResult =
  | "DUPLICATE" | "INVALID_SIGNATURE" | "UNKNOWN_ORDER" | "AMOUNT_MISMATCH" | "UNSUPPORTED_STATUS"
  | "IGNORED_STALE" | "PAID_BOOKING_CLOSED" | `APPLIED_${string}` | "NOT_AT_GATEWAY";

/**
 * Sumber kebenaran status pembayaran: Get Status API Midtrans (server-ke-server, ber-signature).
 * Dipakai oleh webhook (setelah signature notifikasi valid) dan oleh sinkronisasi setelah redirect.
 * Isi body notifikasi / query redirect TIDAK pernah dipakai langsung untuk mengubah status.
 */
export async function syncPaymentFromGateway(orderId: string, source: "notification" | "status_sync"): Promise<SyncResult> {
  if (!ORDER_ID_RE.test(orderId)) return "UNKNOWN_ORDER";
  const status = await getTransactionStatus(orderId);
  if (!status) return "NOT_AT_GATEWAY";
  return applyStatus(status, source, verifySignature(status, midtransConfig().serverKey) && status.order_id === orderId);
}

async function applyStatus(p: MidtransStatusPayload, source: string, signatureValid: boolean): Promise<SyncResult> {
  const { data, error } = await createAdminClient().rpc("apply_payment_status", {
    p_order_id: String(p.order_id ?? ""),
    p_transaction_status: String(p.transaction_status ?? ""),
    p_fraud_status: String(p.fraud_status ?? ""),
    p_gross_amount: parseAmount(p.gross_amount),
    p_currency: String(p.currency ?? "IDR"),
    p_transaction_id: String(p.transaction_id ?? ""),
    p_event_key: `${eventKey(p)}${signatureValid ? "" : ":invalid"}`,
    p_event_type: source,
    p_payload_redacted: redactPayload(p),
    p_signature_valid: signatureValid,
  });
  if (error) throw new Error(`apply_payment_status gagal: ${error.code}`);
  console.info("[payment] sync", { orderId: p.order_id, source, result: data });
  return data as SyncResult;
}

/** Catat notifikasi dengan signature tidak valid (untuk audit), tanpa mengubah status. */
export async function recordInvalidNotification(p: MidtransStatusPayload, bodyHash: string): Promise<void> {
  await createAdminClient().rpc("apply_payment_status", {
    p_order_id: String(p.order_id ?? "").slice(0, 60),
    p_transaction_status: String(p.transaction_status ?? "").slice(0, 30),
    p_fraud_status: "",
    p_gross_amount: 0,
    p_currency: "IDR",
    p_transaction_id: "",
    p_event_key: `midtrans:invalid:${bodyHash}`,
    p_event_type: "notification",
    p_payload_redacted: redactPayload(p),
    p_signature_valid: false,
  });
}
