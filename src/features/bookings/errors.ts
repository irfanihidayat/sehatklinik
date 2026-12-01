/** Kode error dari fungsi SQL booking (lihat migration 20261201000800) → pesan untuk pengguna. */
const MESSAGES: Record<string, string> = {
  AUTH_REQUIRED: "Silakan masuk terlebih dahulu.",
  FORBIDDEN: "Anda tidak memiliki akses untuk tindakan ini.",
  PATIENT_PROFILE_REQUIRED: "Lengkapi data pasien terlebih dahulu.",
  PATIENT_NOT_FOUND: "Data pasien tidak ditemukan.",
  SLOT_UNAVAILABLE: "Slot tersebut tidak lagi tersedia. Silakan pilih waktu lain.",
  PATIENT_OVERLAP: "Anda sudah memiliki booking pada waktu yang beririsan.",
  TOO_MANY_PENDING: "Anda memiliki 3 booking yang menunggu pembayaran. Selesaikan atau batalkan salah satunya terlebih dahulu.",
  PAYMENT_OPTION_INVALID: "Opsi pembayaran tidak tersedia.",
  NOTES_TOO_LONG: "Catatan terlalu panjang (maksimal 500 karakter).",
  BOOKING_NOT_FOUND: "Booking tidak ditemukan.",
  INVALID_STATUS: "Status booking saat ini tidak memungkinkan tindakan tersebut.",
  CANCEL_NOT_ALLOWED: "Pembatalan oleh pasien tidak diizinkan. Silakan hubungi klinik.",
  CANCEL_WINDOW_PASSED: "Batas waktu pembatalan/penjadwalan ulang sudah lewat. Silakan hubungi klinik.",
  RESCHEDULE_NOT_ALLOWED: "Penjadwalan ulang oleh pasien tidak diizinkan. Silakan hubungi klinik.",
  RESCHEDULE_LIMIT: "Batas penjadwalan ulang untuk booking ini sudah tercapai.",
  TRANSITION_NOT_ALLOWED: "Perubahan status tersebut tidak diizinkan.",
  TOO_EARLY: "Tindakan ini belum dapat dilakukan untuk waktu appointment tersebut.",
};

export function bookingErrorMessage(code: string | undefined): string {
  return (code && MESSAGES[code]) || "Terjadi kesalahan. Silakan coba lagi.";
}

export const isKnownBookingError = (code: string | undefined) => Boolean(code && code in MESSAGES);
