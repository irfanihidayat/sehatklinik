/**
 * Template WhatsApp (murni). Hanya variabel terdaftar yang diizinkan (docs/WHATSAPP_CMS_RULES.md §3);
 * template tidak pernah dieksekusi sebagai kode — hanya substitusi teks {{nama}}.
 */
export const TEMPLATE_VARIABLES = [
  "patient_name", "booking_code", "doctor_name", "service_name", "booking_date",
  "booking_time", "payment_amount", "payment_status", "clinic_name", "clinic_address",
] as const;
export type TemplateVariable = (typeof TEMPLATE_VARIABLES)[number];
export type TemplateValues = Record<TemplateVariable, string>;

export const SAMPLE_VALUES: TemplateValues = {
  patient_name: "Budi Santoso",
  booking_code: "SK261207-1A2B3C",
  doctor_name: "dr. Contoh",
  service_name: "Konsultasi Umum",
  booking_date: "Senin, 7 Desember 2026",
  booking_time: "09.30",
  payment_amount: "Rp 150.000",
  payment_status: "Lunas",
  clinic_name: "SehatKlinik",
  clinic_address: "Jl. Contoh No. 1",
};

export const MAX_TEMPLATE_LENGTH = 1000;
const VAR_RE = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

export function extractVariables(body: string): string[] {
  return [...new Set([...body.matchAll(VAR_RE)].map((m) => m[1]))];
}

/** Daftar masalah template (kosong = valid). */
export function validateTemplate(body: string): string[] {
  const issues: string[] = [];
  if (!body.trim()) issues.push("Isi template wajib diisi.");
  if (body.length > MAX_TEMPLATE_LENGTH) issues.push(`Maksimal ${MAX_TEMPLATE_LENGTH} karakter.`);
  const unknown = extractVariables(body).filter((v) => !(TEMPLATE_VARIABLES as readonly string[]).includes(v));
  if (unknown.length) issues.push(`Variabel tidak dikenal: ${unknown.map((v) => `{{${v}}}`).join(", ")}`);
  if (/\{\{(?![^{}]*\}\})/.test(body)) issues.push("Ada kurung kurawal {{ yang tidak ditutup.");
  return issues;
}

/** Nilai variabel dibersihkan: tanpa karakter kontrol, satu baris, panjang dibatasi. */
function clean(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
}

export function renderTemplate(body: string, values: TemplateValues): string {
  return body.replace(VAR_RE, (whole, name: string) =>
    (TEMPLATE_VARIABLES as readonly string[]).includes(name) ? clean(values[name as TemplateVariable] ?? "") : whole,
  );
}
