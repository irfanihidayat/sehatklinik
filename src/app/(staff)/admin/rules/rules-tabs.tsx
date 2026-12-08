"use client";

import { RulesForm } from "@/components/admin/rules/rules-form";

/*
 * Definisi field & teks dampak per tab. Teks dampak hanya informasi; validasi ada di server.
 */
const hours = (m: string) => {
  const n = Number(m);
  return Number.isFinite(n) ? (n >= 60 ? `${(n / 60).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jam` : `${n} menit`) : m;
};

export function BookingRulesTab({ current }: { current: Record<string, unknown> }) {
  return (
    <RulesForm
      group="booking"
      current={current}
      fields={[
        { key: "booking_enabled", kind: "toggle", label: "Booking online aktif", hint: "Bila dimatikan, pasien tidak dapat melihat slot atau membuat booking baru." },
        { key: "min_advance_minutes", kind: "number", label: "Jarak minimal sebelum appointment", unit: "menit", min: 0, max: 10080, hint: "Slot yang dimulai lebih cepat dari ini tidak ditampilkan." },
        { key: "max_advance_days", kind: "number", label: "Maksimal hari ke depan", unit: "hari", min: 1, max: 365, hint: "Pasien hanya dapat membooking sampai sekian hari ke depan." },
        { key: "default_slot_interval_minutes", kind: "number", label: "Interval slot default", unit: "menit", min: 5, max: 240, hint: "Dipakai untuk jam praktik khusus bila dokter tidak memiliki jadwal mingguan di hari tsb." },
        { key: "pending_payment_expiry_minutes", kind: "number", label: "Batas waktu pembayaran", unit: "menit", min: 5, max: 1440, hint: "Booking yang belum dibayar akan kedaluwarsa dan slotnya dilepas." },
      ]}
      impact={(d) => [
        d.booking_enabled === "false" ? "Booking online DITUTUP: tombol booking di website dinonaktifkan." : null,
        `Pasien dapat membooking mulai ${hours(d.min_advance_minutes)} dari sekarang hingga ${d.max_advance_days} hari ke depan.`,
        `Booking baru menunggu pembayaran maksimal ${hours(d.pending_payment_expiry_minutes)}. Booking yang sudah ada tidak berubah.`,
      ].filter(Boolean).join(" ")}
    />
  );
}

export function PaymentRulesTab({ current }: { current: Record<string, unknown> }) {
  return (
    <RulesForm
      group="payment"
      current={current}
      fields={[
        { key: "payment_mode", kind: "select", label: "Mode pembayaran", hint: "Opsi pembayaran yang ditawarkan saat booking.", options: [
          ["FULL", "Bayar penuh online"], ["FULL_OR_DEPOSIT", "Pasien memilih: penuh atau DP"], ["DEPOSIT_PERCENTAGE", "Wajib DP (persentase)"],
          ["DEPOSIT_FIXED", "Wajib DP (nominal tetap)"], ["ONSITE", "Bayar di klinik saja"],
        ] },
        { key: "allow_pay_at_clinic", kind: "toggle", label: "Izinkan bayar di klinik", hint: "Menambahkan opsi bayar di klinik; booking dengan opsi ini langsung terkonfirmasi." },
        { key: "deposit_type", kind: "select", label: "Jenis DP (untuk mode penuh atau DP)", hint: "Mode “Wajib DP” memakai jenisnya sendiri.", options: [["PERCENTAGE", "Persentase dari tarif"], ["FIXED", "Nominal tetap (Rp)"]] },
        { key: "deposit_value", kind: "number", label: "Nilai DP", unit: "% atau Rp", min: 1, max: 100000000, hint: "Persen (1–100) bila persentase; Rupiah bila nominal tetap. DP tidak pernah melebihi tarif." },
      ]}
      impact={(d) => {
        const type = d.payment_mode === "DEPOSIT_FIXED" ? "FIXED" : d.payment_mode === "DEPOSIT_PERCENTAGE" ? "PERCENTAGE" : d.deposit_type;
        const example = 200000;
        const dp = type === "FIXED" ? Math.min(Number(d.deposit_value), example) : Math.round(example * Math.min(Number(d.deposit_value), 100) / 100);
        const parts = [
          d.payment_mode === "ONSITE" ? "Semua booking baru langsung terkonfirmasi tanpa pembayaran online." : null,
          ["FULL_OR_DEPOSIT", "DEPOSIT_FIXED", "DEPOSIT_PERCENTAGE"].includes(d.payment_mode) && Number.isFinite(dp)
            ? `Contoh: layanan Rp 200.000 → DP Rp ${dp.toLocaleString("id-ID")}.` : null,
          d.allow_pay_at_clinic === "true" ? "Pasien dapat memilih bayar di klinik." : null,
          "Hanya berlaku untuk booking baru.",
        ];
        return parts.filter(Boolean).join(" ");
      }}
    />
  );
}

export function CancellationRulesTab({ current }: { current: Record<string, unknown> }) {
  return (
    <RulesForm
      group="cancellation"
      current={current}
      fields={[
        { key: "allow_patient_cancel", kind: "toggle", label: "Pasien boleh membatalkan sendiri", hint: "Staf tetap dapat membatalkan." },
        { key: "cancel_before_minutes", kind: "number", label: "Batas pembatalan/reschedule", unit: "menit sebelum appointment", min: 0, max: 10080, hint: "Berlaku untuk booking terkonfirmasi. Booking yang masih menunggu pembayaran selalu dapat dibatalkan." },
        { key: "allow_patient_reschedule", kind: "toggle", label: "Pasien boleh menjadwalkan ulang sendiri", hint: "Ke slot lain dengan dokter & layanan yang sama." },
        { key: "reschedule_limit", kind: "number", label: "Maksimal reschedule per booking", unit: "kali", min: 0, max: 10, hint: "0 = pasien tidak dapat menjadwalkan ulang." },
      ]}
      impact={(d) => `Pasien dapat ${d.allow_patient_cancel === "true" ? "membatalkan" : "tidak dapat membatalkan"} dan ${d.allow_patient_reschedule === "true" ? `menjadwalkan ulang (maks. ${d.reschedule_limit}×)` : "tidak dapat menjadwalkan ulang"} sampai ${hours(d.cancel_before_minutes)} sebelum appointment. Refund atas pembatalan diproses manual.`}
    />
  );
}
