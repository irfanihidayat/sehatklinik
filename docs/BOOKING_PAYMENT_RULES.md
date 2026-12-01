# Booking & Payment Business Rules
## SehatKlinik

## 1. Configurable booking rules

Suggested keys in `clinic_rules`:

| Key | Example default | Description |
|---|---:|---|
| `booking_enabled` | true | Online booking aktif |
| `min_advance_minutes` | 120 | Minimal jarak booking |
| `max_advance_days` | 30 | Maksimal hari ke depan |
| `default_slot_interval_minutes` | 30 | Interval slot default |
| `max_patients_per_slot` | 1 | Kapasitas slot |
| `pending_payment_expiry_minutes` | 30 | Batas pembayaran |
| `allow_patient_cancel` | true | Pasien boleh membatalkan |
| `cancel_before_minutes` | 720 | Batas pembatalan |
| `allow_patient_reschedule` | true | Pasien boleh reschedule |
| `reschedule_limit` | 1 | Maksimum reschedule |
| `payment_mode` | `FULL_OR_DEPOSIT` | Mode pembayaran |
| `allow_pay_at_clinic` | false | Bayar di klinik |

Semua nilai di atas hanya contoh awal. Admin harus dapat mengubahnya melalui UI dengan validasi.

## 2. Slot generation

Slot harus dihitung berdasarkan:
- Jadwal aktif dokter.
- Hari dan jam praktik.
- Durasi layanan.
- Interval slot.
- Pengecualian jadwal dan hari libur.
- Booking aktif yang sudah memesan waktu.
- Minimum dan maksimum advance booking.
- Zona waktu `Asia/Jakarta`.

Jangan menganggap slot tersedia hanya karena belum muncul di daftar booking yang diambil browser. Validasi ulang secara atomik saat membuat booking.

## 3. Booking creation

1. Terima service, doctor, date/time, dan patient reference.
2. Verifikasi user berhak menggunakan patient record tersebut.
3. Ambil harga dan durasi dari database.
4. Ambil booking rules aktif.
5. Validasi dokter menyediakan layanan tersebut.
6. Validasi jadwal dan exception.
7. Validasi batas booking.
8. Buat booking secara atomik dengan pencegahan overlap.
9. Buat payment record sesuai mode.
10. Commit.
11. Buat event notifikasi setelah transaksi berhasil.

Jika langkah kritis gagal, jangan tinggalkan booking/payment dalam kondisi tidak konsisten.

## 4. Payment modes

- `FULL`: pasien membayar 100%.
- `DEPOSIT_FIXED`: pasien membayar nominal DP.
- `DEPOSIT_PERCENTAGE`: DP berdasarkan persentase.
- `ONSITE`: pembayaran di klinik.
- `FULL_OR_DEPOSIT`: admin memilih opsi yang tersedia.

Jumlah pembayaran dihitung di server. Harga layanan disalin ke `price_snapshot` pada saat booking agar perubahan harga di kemudian hari tidak mengubah transaksi lama.

## 5. Payment state rules

- `PENDING` tidak sama dengan `PAID`.
- Hanya webhook tervalidasi atau proses administratif yang sah yang dapat mengubah status.
- Webhook duplikat tidak boleh membuat perubahan ganda.
- Validasi order ID, amount, currency, dan status gateway.
- Simpan payment event untuk audit.
- Status `CONFIRMED` mengikuti kebijakan pembayaran yang berlaku.
- Untuk `ONSITE`, booking dapat dikonfirmasi tanpa payment online jika admin mengaktifkan aturan tersebut.

## 6. Cancellation and reschedule

- Periksa status booking.
- Periksa waktu sebelum appointment.
- Periksa aturan pembatalan/reschedule.
- Pastikan slot baru tersedia sebelum reschedule.
- Update jadwal secara atomik.
- Catat aktor dan alasan.
- Kirim notifikasi setelah perubahan tersimpan.
- Refund mengikuti kebijakan dan proses gateway; jangan mengklaim refund selesai jika belum dikonfirmasi.

## 7. Expiration

Cron/job mencari booking `PENDING_PAYMENT` yang `expires_at` telah lewat. Proses harus:
- Aman dijalankan berkali-kali.
- Mengubah status hanya jika masih memenuhi kondisi.
- Mencatat event.
- Melepaskan slot berdasarkan status/constraint.
- Tidak membatalkan booking yang sudah dibayar atau dikonfirmasi.

## 8. Timezone

- Simpan timestamp dengan `timestamptz`.
- Interpretasikan jadwal klinik dalam `Asia/Jakarta`.
- API harus menerima timestamp/format yang eksplisit.
- Hindari parsing tanggal ambigu seperti `01/02/2026`.
- Uji perubahan tanggal di sekitar tengah malam dan batas zona waktu.
