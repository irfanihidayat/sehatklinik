# WhatsApp, CMS & System Rules
## SehatKlinik

## 1. WhatsApp provider abstraction

Implementasikan interface provider agar aplikasi tidak bergantung pada satu vendor.

Provider awal:
- Fonnte, jika akun dan API token tersedia.
- WhatsApp Cloud API, jika Meta Business setup tersedia.

Jangan mengarang endpoint. Gunakan dokumentasi resmi provider yang dipilih dan verifikasi format request/response aktual.

## 2. Notification events

| Event key | Trigger |
|---|---|
| `booking_created` | Booking tersimpan |
| `payment_instruction` | Transaksi pembayaran dibuat |
| `payment_success` | Payment tervalidasi |
| `booking_confirmed` | Booking dikonfirmasi |
| `appointment_reminder_1d` | H-1 appointment |
| `appointment_reminder_same_day` | Reminder hari yang sama |
| `booking_cancelled` | Booking dibatalkan |
| `booking_rescheduled` | Jadwal berubah |

## 3. Template variables

- `{{patient_name}}`
- `{{booking_code}}`
- `{{doctor_name}}`
- `{{service_name}}`
- `{{booking_date}}`
- `{{booking_time}}`
- `{{payment_amount}}`
- `{{payment_status}}`
- `{{clinic_name}}`
- `{{clinic_address}}`

Template renderer harus melakukan escaping dan hanya mengizinkan variable yang terdaftar. Jangan menjalankan template sebagai JavaScript.

## 4. Message delivery

Gunakan outbox/queue:
1. Simpan event notifikasi setelah transaksi bisnis commit.
2. Worker mengambil event pending.
3. Buat idempotency key.
4. Kirim ke provider.
5. Simpan response.
6. Retry error sementara dengan batas percobaan.
7. Tandai permanent failure dan tampilkan di admin.

Jangan retry tanpa batas. Jangan mengirim pesan berulang hanya karena cron dijalankan ulang.

## 5. WhatsApp policy

- Pesan proaktif melalui WhatsApp Business Platform dapat memerlukan template yang disetujui.
- Ikuti aturan customer service window, opt-in, template category, dan kebijakan Meta/provider.
- Sediakan cara bagi pasien untuk menghubungi klinik.
- Jangan memasukkan diagnosis atau detail medis sensitif ke pesan.
- Mask nomor telepon pada log admin bila tidak diperlukan secara penuh.

## 6. CMS

Admin dapat mengelola:
- Homepage hero title/subtitle/image/CTA.
- About clinic.
- Services content.
- Doctor public profile.
- FAQ.
- Contact information.
- Footer.
- SEO title/description.
- Terms and privacy pages.

Status halaman:
- `DRAFT`
- `PUBLISHED`

CMS harus:
- Memvalidasi input.
- Men-sanitize rich text.
- Membatasi ukuran dan tipe file.
- Menggunakan Supabase Storage.
- Menyimpan alt text gambar.
- Menginvalidasi cache setelah publish.
- Mencatat perubahan penting ke audit log.

## 7. System settings vs secrets

Boleh dikelola melalui UI:
- Nama klinik.
- Alamat.
- Telepon.
- Jam operasional.
- Aturan booking.
- Aturan pembayaran.
- Template notifikasi.
- Konten website.

Tidak boleh disimpan di public settings:
- Supabase service role key.
- Midtrans Server Key.
- WhatsApp API token.
- Cron secret.

Secret harus berada di environment server atau secret manager yang aman. Jika admin perlu mengganti token, buat mekanisme server-side yang tidak pernah mengembalikan token utuh ke browser.
