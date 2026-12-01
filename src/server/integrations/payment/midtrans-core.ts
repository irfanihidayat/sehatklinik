/**
 * Bagian murni integrasi Midtrans (tanpa I/O) — dapat diuji unit.
 *
 * Signature notifikasi/status: SHA512(order_id + status_code + gross_amount + ServerKey),
 * gross_amount PERSIS seperti dikirim Midtrans (mis. "10000.00"). Format ini diverifikasi
 * terhadap respons Get Status Sandbox (lihat laporan Fase 6), bukan hanya dari dokumentasi.
 */
import { createHash, timingSafeEqual } from "node:crypto";

export type MidtransStatusPayload = {
  order_id?: unknown;
  status_code?: unknown;
  gross_amount?: unknown;
  signature_key?: unknown;
  transaction_status?: unknown;
  fraud_status?: unknown;
  transaction_id?: unknown;
  currency?: unknown;
  payment_type?: unknown;
  transaction_time?: unknown;
  settlement_time?: unknown;
  status_message?: unknown;
};

const s = (v: unknown) => (typeof v === "string" ? v : "");

export function computeSignature(orderId: string, statusCode: string, grossAmount: string, serverKey: string): string {
  return createHash("sha512").update(orderId + statusCode + grossAmount + serverKey).digest("hex");
}

/** Verifikasi signature_key secara constant-time. */
export function verifySignature(p: MidtransStatusPayload, serverKey: string): boolean {
  const given = s(p.signature_key).toLowerCase();
  if (!/^[0-9a-f]{128}$/.test(given) || !s(p.order_id) || !s(p.status_code) || !s(p.gross_amount)) return false;
  const expected = computeSignature(s(p.order_id), s(p.status_code), s(p.gross_amount), serverKey);
  return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(expected, "hex"));
}

/** Simpan hanya field yang diperlukan untuk audit; buang signature & data instrumen pembayaran. */
export function redactPayload(p: MidtransStatusPayload): Record<string, string> {
  const keep = ["order_id", "transaction_id", "transaction_status", "fraud_status", "status_code", "gross_amount",
    "currency", "payment_type", "transaction_time", "settlement_time", "status_message"] as const;
  const out: Record<string, string> = {};
  for (const k of keep) if (typeof p[k] === "string" && p[k]) out[k] = (p[k] as string).slice(0, 200);
  return out;
}

/** Kunci idempotensi: event yang sama dari Midtrans (atau sinkronisasi ulang dengan status sama) diproses sekali. */
export function eventKey(p: MidtransStatusPayload): string {
  return ["midtrans", s(p.transaction_id) || s(p.order_id), s(p.transaction_status).toLowerCase(), s(p.fraud_status).toLowerCase(), s(p.status_code)].join(":");
}

/** gross_amount "10000.00" → 10000 (nilai Rupiah); NaN bila tidak valid. */
export function parseAmount(v: unknown): number {
  return typeof v === "string" && /^\d+(\.\d{1,2})?$/.test(v) ? Number(v) : Number.NaN;
}

/** Order ID yang kita terbitkan: SK + YYMMDD + "-" + 6 hex + "-" + urutan. Batas Midtrans 50 karakter. */
export const ORDER_ID_RE = /^SK\d{6}-[0-9A-F]{6}-\d{1,3}$/;
