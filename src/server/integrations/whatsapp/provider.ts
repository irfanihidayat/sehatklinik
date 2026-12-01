import "server-only";
export { normalizePhone } from "@/features/notifications/phone";

/*
 * Adapter WhatsApp (docs/TRD.md §8). Endpoint & format Fonnte dari dokumentasi resmi
 * (docs.fonnte.com/api-send-message, /api-device-profile). Respons sukses Fonnte berarti pesan
 * MASUK ANTREAN provider ("message in queue"), bukan bukti terkirim ke ponsel pasien.
 */

export type SendOutcome =
  | { outcome: "SENT"; providerMessageId?: string }      // diterima provider
  | { outcome: "SIMULATED" }                              // mode uji: tidak dikirim
  | { outcome: "RETRY"; error: string }                   // gagal sementara
  | { outcome: "FAIL"; error: string };                   // gagal permanen

export interface WhatsAppProvider {
  readonly name: string;
  readonly simulated: boolean;
  send(input: { to: string; message: string }): Promise<SendOutcome>;
  status(): Promise<{ ok: boolean; detail: string }>;
}

class SimulatedProvider implements WhatsAppProvider {
  readonly name = "simulated";
  readonly simulated = true;
  async send(): Promise<SendOutcome> {
    return { outcome: "SIMULATED" };
  }
  async status() {
    return { ok: false, detail: "Mode simulasi: token WhatsApp belum dikonfigurasi. Pesan tidak dikirim." };
  }
}

// Alasan gagal Fonnte yang tidak akan berhasil bila diulang.
const PERMANENT = [/token invalid/i, /target invalid/i, /input invalid/i, /devices must belong/i];

class FonnteProvider implements WhatsAppProvider {
  readonly name = "fonnte";
  readonly simulated = false;
  constructor(private readonly token: string, private readonly baseUrl: string) {}

  private async post(path: string, form: Record<string, string>) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "POST",
      headers: { Authorization: this.token },
      body: new URLSearchParams(form),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { res, json };
  }

  async send({ to, message }: { to: string; message: string }): Promise<SendOutcome> {
    try {
      // countryCode "0": nomor sudah berformat internasional (dinormalisasi sebelumnya).
      const { res, json } = await this.post("/send", { target: to, message, countryCode: "0" });
      if (json && (json.status === true)) {
        const id = Array.isArray(json.id) ? String(json.id[0] ?? "") : undefined;
        return { outcome: "SENT", providerMessageId: id || undefined };
      }
      const reason = String(json?.reason ?? json?.detail ?? `HTTP ${res.status}`).slice(0, 200);
      if (res.status >= 500 || !json) return { outcome: "RETRY", error: reason };
      return PERMANENT.some((r) => r.test(reason)) ? { outcome: "FAIL", error: reason } : { outcome: "RETRY", error: reason };
    } catch (e) {
      return { outcome: "RETRY", error: `request gagal: ${(e as Error).name}` };
    }
  }

  async status() {
    try {
      const { json } = await this.post("/device", {});
      if (json?.status === true) {
        return { ok: json.device_status === "connect", detail: `Perangkat ${String(json.device_status)}; kuota ${String(json.quota ?? "-")}` };
      }
      return { ok: false, detail: String(json?.reason ?? "Tidak dapat memeriksa perangkat.") };
    } catch (e) {
      return { ok: false, detail: `Gagal menghubungi Fonnte: ${(e as Error).name}` };
    }
  }
}

/**
 * Provider dari environment. Tanpa token → mode simulasi (tidak pernah mengklaim terkirim).
 * WHATSAPP_DRY_RUN=true memaksa simulasi walau token ada — WAJIB untuk server pengujian agar
 * data uji (nomor rekaan) tidak pernah menerima pesan sungguhan.
 */
export function getWhatsAppProvider(): WhatsAppProvider {
  const name = (process.env.WHATSAPP_PROVIDER ?? "fonnte").toLowerCase();
  const token = process.env.WHATSAPP_API_TOKEN;
  if (!token || process.env.WHATSAPP_DRY_RUN === "true") return new SimulatedProvider();
  if (name === "fonnte") return new FonnteProvider(token, (process.env.WHATSAPP_API_URL || "https://api.fonnte.com").replace(/\/$/, ""));
  // Provider lain (mis. WhatsApp Cloud API) belum diimplementasikan; jangan mengirim lewat endpoint tebakan.
  console.warn(`[whatsapp] provider "${name}" belum didukung; memakai mode simulasi`);
  return new SimulatedProvider();
}
