import "server-only";
import type { MidtransStatusPayload } from "./midtrans-core";

/*
 * Adapter Midtrans (server-only). Server Key tidak pernah dikirim ke browser.
 * Endpoint sandbox diverifikasi dari dokumentasi resmi dan uji langsung ke Sandbox.
 * Endpoint production Snap dari dokumentasi; base URL Get Status production BELUM terverifikasi
 * di dokumentasi yang dibaca — wajib diverifikasi sebelum go-live.
 */

export type MidtransConfig = { serverKey: string; clientKey: string; isProduction: boolean };

export function midtransConfig(): MidtransConfig {
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  const clientKey = process.env.MIDTRANS_CLIENT_KEY ?? process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;
  if (!serverKey || !clientKey) throw new Error("MIDTRANS_SERVER_KEY / MIDTRANS_CLIENT_KEY belum diisi.");
  const isProduction = process.env.MIDTRANS_IS_PRODUCTION === "true";
  if (!isProduction && (!serverKey.startsWith("SB-") || !clientKey.startsWith("SB-"))) {
    throw new Error("Mode sandbox membutuhkan key Sandbox (berawalan SB-).");
  }
  return { serverKey, clientKey, isProduction };
}

const urls = (prod: boolean) => ({
  snap: prod ? "https://app.midtrans.com/snap/v1/transactions" : "https://app.sandbox.midtrans.com/snap/v1/transactions",
  api: prod ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com",
  snapJs: prod ? "https://app.midtrans.com/snap/snap.js" : "https://app.sandbox.midtrans.com/snap/snap.js",
});

export const snapJsUrl = (isProduction: boolean) => urls(isProduction).snapJs;

function headers(serverKey: string) {
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`,
  };
}

/** "YYYY-MM-DD HH:MM:SS +0700" untuk expiry.start_time. */
function jakartaTimestamp(d: Date): string {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)!.value;
  return `${g("year")}-${g("month")}-${g("day")} ${g("hour") === "24" ? "00" : g("hour")}:${g("minute")}:${g("second")} +0700`;
}

export async function createSnapTransaction(input: {
  orderId: string;
  amount: number;
  itemName: string;
  customer: { name: string; phone: string; email: string | null };
  expiryMinutes: number;
  finishUrl: string;
}): Promise<{ ok: true; token: string; redirectUrl: string } | { ok: false; error: string }> {
  const cfg = midtransConfig();
  const body = {
    transaction_details: { order_id: input.orderId, gross_amount: Math.round(input.amount) },
    item_details: [{ id: input.orderId.slice(0, 50), price: Math.round(input.amount), quantity: 1, name: input.itemName.slice(0, 50) }],
    customer_details: { first_name: input.customer.name.slice(0, 50), phone: input.customer.phone, ...(input.customer.email ? { email: input.customer.email } : {}) },
    // Kedaluwarsa transaksi gateway = sisa waktu booking, agar pembayaran tidak diterima setelah slot dilepas.
    expiry: { start_time: jakartaTimestamp(new Date()), unit: "minutes", duration: Math.max(1, Math.floor(input.expiryMinutes)) },
    callbacks: { finish: input.finishUrl },
  };
  try {
    const res = await fetch(urls(cfg.isProduction).snap, {
      method: "POST",
      headers: headers(cfg.serverKey),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as { token?: string; redirect_url?: string; error_messages?: string[] };
    if (res.status !== 201 || !json.token || !json.redirect_url) {
      return { ok: false, error: `snap ${res.status}: ${(json.error_messages ?? []).join("; ").slice(0, 300)}` };
    }
    return { ok: true, token: json.token, redirectUrl: json.redirect_url };
  } catch (e) {
    return { ok: false, error: `snap request gagal: ${(e as Error).name}` };
  }
}

/** Get Status API. null bila transaksi belum ada di Midtrans (404). Melempar bila gateway tidak dapat dihubungi. */
export async function getTransactionStatus(orderId: string): Promise<MidtransStatusPayload | null> {
  const cfg = midtransConfig();
  const res = await fetch(`${urls(cfg.isProduction).api}/v2/${encodeURIComponent(orderId)}/status`, {
    headers: headers(cfg.serverKey),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => null)) as MidtransStatusPayload | null;
  if (!json) throw new Error(`Get Status ${res.status}: respons tidak valid`);
  if (json.status_code === "404") return null;
  if (!res.ok) throw new Error(`Get Status ${res.status}`);
  return json;
}
