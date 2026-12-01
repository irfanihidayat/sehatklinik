import "server-only";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { readSetting } from "@/features/cms/settings";
import { renderTemplate, type TemplateValues } from "@/features/notifications/template";
import { clinicTimeOf, formatClinicDate, clinicDateOf } from "@/features/bookings/time";
import { formatRupiah } from "@/lib/format";
import { getWhatsAppProvider, normalizePhone, type SendOutcome } from "./integrations/whatsapp/provider";

const PAYMENT_LABEL: Record<string, string> = {
  UNPAID: "Belum dibayar", PENDING: "Menunggu", PAID: "Lunas", FAILED: "Gagal", EXPIRED: "Kedaluwarsa",
  CANCELLED: "Dibatalkan", REFUNDED: "Dikembalikan", PARTIALLY_REFUNDED: "Dikembalikan sebagian",
};
const REMINDERS = new Set(["appointment_reminder_1d", "appointment_reminder_same_day"]);

export type OutboxSummary = { claimed: number; sent: number; simulated: number; skipped: number; retry: number; failed: number };

/**
 * Proses outbox: aman dijalankan berulang/paralel (klaim atomik SKIP LOCKED, idempotency key unik).
 * Data booking dibaca ulang saat kirim agar isi pesan sesuai kondisi terbaru.
 */
export async function processOutbox(limit = 20): Promise<OutboxSummary> {
  const db = createAdminClient();
  const provider = getWhatsAppProvider();
  const summary: OutboxSummary = { claimed: 0, sent: 0, simulated: 0, skipped: 0, retry: 0, failed: 0 };

  const { data: jobs, error } = await db.rpc("claim_notifications", { p_limit: limit });
  if (error) throw new Error(`claim_notifications gagal: ${error.code}`);
  summary.claimed = jobs.length;
  if (!jobs.length) return summary;

  const [{ data: templates }, { data: settings }] = await Promise.all([
    db.from("notification_templates").select("key, body, is_active"),
    db.from("site_settings").select("value_json").eq("key", "clinic.profile").maybeSingle(),
  ]);
  const clinic = readSetting("clinic.profile", settings?.value_json);

  for (const job of jobs) {
    let result: SendOutcome | { outcome: "SKIPPED"; error: string };
    try {
      result = await handle(job, templates ?? [], clinic, provider, db);
    } catch (e) {
      result = { outcome: "RETRY", error: `worker: ${(e as Error).message}`.slice(0, 200) };
    }
    const { error: completeError } = await db.rpc("complete_notification", {
      p_id: job.id,
      p_outcome: result.outcome,
      p_provider: provider.name,
      p_provider_message_id: "providerMessageId" in result ? (result.providerMessageId ?? "") : "",
      p_error: "error" in result ? result.error : "",
    });
    if (completeError) console.error("[notify] complete gagal", { id: job.id, code: completeError.code });
    const key = { SENT: "sent", SIMULATED: "simulated", SKIPPED: "skipped", RETRY: "retry", FAIL: "failed" }[result.outcome] as keyof OutboxSummary;
    summary[key]++;
  }
  console.info("[notify] outbox", summary);
  return summary;
}

type Job = { id: string; booking_id: string | null; template_key: string; event_key: string | null };

async function handle(
  job: Job,
  templates: { key: string; body: string; is_active: boolean }[],
  clinic: { name: string; address: string },
  provider: ReturnType<typeof getWhatsAppProvider>,
  db: ReturnType<typeof createAdminClient>,
): Promise<SendOutcome | { outcome: "SKIPPED"; error: string }> {
  const template = templates.find((t) => t.key === job.template_key);
  if (!template?.is_active) return { outcome: "SKIPPED", error: "Template nonaktif" };
  if (!job.booking_id) return { outcome: "SKIPPED", error: "Booking tidak ada" };

  const { data: b } = await db
    .from("bookings")
    .select("booking_code, status, appointment_start, services(name), doctors(full_name), patients(full_name, phone), payments(amount, status, created_at)")
    .eq("id", job.booking_id)
    .maybeSingle();
  if (!b || !b.patients) return { outcome: "SKIPPED", error: "Booking tidak ditemukan" };

  // Pengingat hanya relevan untuk booking yang masih terkonfirmasi dan belum lewat.
  if (job.event_key && REMINDERS.has(job.event_key)) {
    if (b.status !== "CONFIRMED") return { outcome: "SKIPPED", error: `Status booking ${b.status}` };
    if (new Date(b.appointment_start) <= new Date()) return { outcome: "SKIPPED", error: "Appointment sudah lewat" };
  }

  const to = normalizePhone(b.patients.phone);
  if (!to) return { outcome: "FAIL", error: "Nomor tujuan tidak valid" };

  const payment = [...b.payments].sort((x, y) => x.created_at.localeCompare(y.created_at)).at(-1);
  const values: TemplateValues = {
    patient_name: b.patients.full_name,
    booking_code: b.booking_code,
    doctor_name: b.doctors?.full_name ?? "",
    service_name: b.services?.name ?? "",
    booking_date: formatClinicDate(clinicDateOf(b.appointment_start)),
    booking_time: clinicTimeOf(b.appointment_start),
    payment_amount: payment ? formatRupiah(payment.amount) : "",
    payment_status: payment ? (PAYMENT_LABEL[payment.status] ?? payment.status) : "",
    clinic_name: clinic.name,
    clinic_address: clinic.address,
  };
  return provider.send({ to, message: renderTemplate(template.body, values) });
}

/**
 * Proses outbox setelah respons dikirim (tidak memperlambat pengguna).
 * Gagal di sini aman: baris tetap PENDING dan diproses cron berikutnya.
 */
export function kickOutbox(): void {
  after(() => processOutbox().then(() => undefined).catch((e: Error) => console.error("[notify] kick gagal", e.message)));
}
