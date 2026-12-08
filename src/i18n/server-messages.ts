import type { Locale } from "./config";

/**
 * Terjemahan pesan dari server (Server Action, validasi Zod, error SQL) yang ditulis dalam
 * Bahasa Indonesia. Diterapkan saat ditampilkan; pesan yang tidak terdaftar tampil apa adanya.
 */
const EN: Record<string, string> = {
  "Periksa kembali isian Anda.": "Please check your input.",
  "Format email tidak valid.": "Invalid email format.",
  "Kata sandi minimal 8 karakter.": "Password must be at least 8 characters.",
  "Kata sandi maksimal 72 karakter.": "Password must be at most 72 characters.",
  "Nomor telepon tidak valid.": "Invalid phone number.",
  "Kata sandi wajib diisi.": "Password is required.",
  "Nama minimal 2 karakter.": "Name must be at least 2 characters.",
  "Konfirmasi kata sandi tidak sama.": "Passwords do not match.",
  "Email belum dikonfirmasi. Periksa kotak masuk Anda.": "Email not confirmed yet. Please check your inbox.",
  "Email atau kata sandi salah.": "Incorrect email or password.",
  "Akun tidak aktif. Hubungi admin klinik.": "This account is inactive. Please contact the clinic admin.",
  "Pendaftaran gagal. Coba lagi beberapa saat lagi.": "Sign-up failed. Please try again shortly.",
  "Pendaftaran berhasil. Silakan cek email Anda untuk konfirmasi akun sebelum masuk.": "Sign-up successful. Please check your email to confirm your account before signing in.",
  "Jika email terdaftar, tautan reset kata sandi telah dikirim.": "If the email is registered, a password reset link has been sent.",
  "Sesi reset tidak valid atau kedaluwarsa. Minta tautan baru.": "The reset session is invalid or expired. Request a new link.",
  "Gagal memperbarui kata sandi. Coba lagi.": "Failed to update the password. Please try again.",
  "Kata sandi berhasil diperbarui.": "Password updated successfully.",
  "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.": "Too many attempts. Please try again in a few minutes.",
  "Terlalu banyak percobaan. Silakan coba lagi beberapa saat lagi.": "Too many attempts. Please try again shortly.",
  "Waktu harus ISO 8601 dengan zona waktu.": "Time must be ISO 8601 with a time zone.",
  "Catatan maksimal 500 karakter.": "Notes can be at most 500 characters.",
  "Tanggal tidak valid.": "Invalid date.",
  "Silakan masuk terlebih dahulu.": "Please sign in first.",
  "Anda tidak memiliki akses untuk tindakan ini.": "You do not have access to this action.",
  "Lengkapi data pasien terlebih dahulu.": "Please complete your patient details first.",
  "Data pasien tidak ditemukan.": "Patient details not found.",
  "Slot tersebut tidak lagi tersedia. Silakan pilih waktu lain.": "That slot is no longer available. Please choose another time.",
  "Anda sudah memiliki booking pada waktu yang beririsan.": "You already have a booking at an overlapping time.",
  "Anda memiliki 3 booking yang menunggu pembayaran. Selesaikan atau batalkan salah satunya terlebih dahulu.": "You have 3 bookings awaiting payment. Complete or cancel one of them first.",
  "Opsi pembayaran tidak tersedia.": "Payment option not available.",
  "Catatan terlalu panjang (maksimal 500 karakter).": "Notes are too long (max 500 characters).",
  "Booking tidak ditemukan.": "Booking not found.",
  "Status booking saat ini tidak memungkinkan tindakan tersebut.": "The current booking status does not allow this action.",
  "Pembatalan oleh pasien tidak diizinkan. Silakan hubungi klinik.": "Cancellation by patients is not allowed. Please contact the clinic.",
  "Batas waktu pembatalan/penjadwalan ulang sudah lewat. Silakan hubungi klinik.": "The cancellation/rescheduling deadline has passed. Please contact the clinic.",
  "Penjadwalan ulang oleh pasien tidak diizinkan. Silakan hubungi klinik.": "Rescheduling by patients is not allowed. Please contact the clinic.",
  "Batas penjadwalan ulang untuk booking ini sudah tercapai.": "The rescheduling limit for this booking has been reached.",
  "Perubahan status tersebut tidak diizinkan.": "That status change is not allowed.",
  "Tindakan ini belum dapat dilakukan untuk waktu appointment tersebut.": "This action is not yet available for that appointment time.",
  "Terjadi kesalahan. Silakan coba lagi.": "Something went wrong. Please try again.",
  "Data pasien sudah ada. Muat ulang halaman.": "Patient details already exist. Please reload the page.",
  "Gagal menyimpan data pasien.": "Failed to save patient details.",
  "Data pasien tersimpan.": "Patient details saved.",
  "Booking dibatalkan. Pembayaran sudah diterima sebelumnya; refund diproses terpisah oleh klinik.": "Booking cancelled. Payment was received earlier; the refund is processed separately by the clinic.",
  "Booking dibatalkan.": "Booking cancelled.",
  "Pilih slot waktu baru.": "Choose a new time slot.",
  "Jadwal booking berhasil diubah.": "Booking rescheduled successfully.",
  "Permintaan tidak valid.": "Invalid request.",
  "Status booking diperbarui.": "Booking status updated.",
  "Pembayaran sudah diterima.": "Payment has already been received.",
  "Gagal menyiapkan pembayaran. Silakan coba lagi.": "Failed to prepare the payment. Please try again.",
};

export function translateServerMessage(locale: Locale, message: string): string {
  return locale === "en" ? (EN[message] ?? message) : message;
}
