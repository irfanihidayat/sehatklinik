# Product Requirements Document (PRD)
## SehatKlinik — Clinic Management & Online Booking System

## 1. Product overview

SehatKlinik adalah aplikasi web untuk membantu klinik mengelola kehadiran pasien dan operasional booking. Pasien dapat menemukan layanan, melihat dokter dan jadwal, membuat janji, melakukan pembayaran sesuai kebijakan klinik, dan menerima notifikasi WhatsApp.

Admin mengelola seluruh data operasional dan konten website dari dashboard tanpa perlu mengubah source code untuk perubahan rutin.

## 2. Goals

- Memudahkan pasien melakukan booking secara online.
- Mengurangi bentrok jadwal dan pencatatan manual.
- Mempermudah pemantauan status booking dan pembayaran.
- Mengirim notifikasi dan pengingat kepada pasien.
- Memberikan kontrol CMS dan business rules kepada admin.
- Menyediakan fondasi yang aman dan dapat dikembangkan.

## 3. Out of scope untuk MVP

- Rekam medis elektronik lengkap.
- Diagnosis, e-prescription, dan clinical decision support.
- Klaim BPJS dan integrasi asuransi.
- Integrasi SATUSEHAT.
- Inventory farmasi dan kasir kompleks.
- Telemedicine/video call.
- Multi-tenant SaaS billing.
- Akuntansi dan payroll.

Fitur di luar scope tidak boleh dibuat setengah jadi atau ditampilkan seolah-olah sudah berfungsi.

## 4. User roles

| Role | Hak akses utama |
|---|---|
| ADMIN | Seluruh konfigurasi dan operasional klinik |
| RECEPTIONIST | Pasien, booking, check-in, dan pembayaran sesuai izin |
| DOCTOR | Jadwal dan daftar appointment yang menjadi kewenangannya |
| PATIENT | Profil dan booking miliknya sendiri |

## 5. Public website

Halaman:
- Homepage
- Daftar layanan
- Detail layanan
- Daftar dokter
- Detail dokter
- Tentang klinik
- FAQ
- Kontak
- Syarat dan ketentuan
- Kebijakan privasi
- Booking

Konten utama dikelola melalui CMS. Konten sistem yang bersifat transaksional tidak boleh diedit melalui rich text CMS.

## 6. Patient booking flow

1. Pasien memilih layanan.
2. Pasien memilih dokter atau opsi dokter yang tersedia.
3. Sistem menampilkan tanggal dan slot yang masih tersedia.
4. Pasien memilih slot.
5. Pasien mengisi identitas minimum yang diperlukan.
6. Server memvalidasi ulang layanan, harga, dokter, jadwal, dan ketersediaan.
7. Sistem membuat booking dan payment record secara konsisten.
8. Jika perlu pembayaran online, sistem membuat transaksi gateway.
9. Pasien menyelesaikan pembayaran.
10. Webhook tervalidasi memperbarui payment dan booking.
11. Pasien menerima notifikasi sesuai aturan.

Pasien tanpa akun dapat diperbolehkan membuat booking dengan verifikasi nomor telepon/OTP pada tahap lanjutan. MVP dapat mensyaratkan akun pasien jika OTP belum tersedia.

## 7. Booking lifecycle

Status:
- `PENDING_PAYMENT`
- `CONFIRMED`
- `CHECKED_IN`
- `IN_PROGRESS`
- `COMPLETED`
- `CANCELLED`
- `NO_SHOW`
- `EXPIRED`

Transisi status harus dibatasi oleh business logic. Contoh:
- Booking online yang mensyaratkan pembayaran tidak boleh `CONFIRMED` sebelum pembayaran memenuhi aturan.
- `COMPLETED` hanya dapat ditetapkan oleh role berwenang.
- Booking yang sudah selesai tidak dapat dibatalkan melalui alur biasa.
- Semua perubahan status dicatat.

## 8. Payment requirements

Mendukung konfigurasi:
- Full payment.
- Deposit fixed amount.
- Deposit percentage.
- Pay at clinic.
- Batas waktu pembayaran.
- Instruksi pembayaran.
- Status pembayaran.
- Riwayat event gateway.

Status payment internal:
- `UNPAID`
- `PENDING`
- `PAID`
- `FAILED`
- `EXPIRED`
- `CANCELLED`
- `REFUNDED`
- `PARTIALLY_REFUNDED`

Refund tidak otomatis dianggap selesai hanya karena admin menekan tombol; integrasikan proses refund gateway atau tandai sebagai proses manual dengan audit trail.

## 9. WhatsApp notifications

Event minimum:
- Booking dibuat.
- Instruksi pembayaran.
- Pembayaran berhasil.
- Booking dikonfirmasi.
- Reminder H-1.
- Reminder sebelum appointment.
- Booking dibatalkan.
- Booking dijadwalkan ulang.
- Perubahan jadwal dokter.

Pesan harus menggunakan template yang dikelola admin. Pesan yang dikirim dicatat pada notification log. Kegagalan pengiriman tidak boleh membatalkan booking atau pembayaran.

## 10. Admin modules

- Dashboard
- Patient management
- Doctor management
- Service management
- Doctor-service assignment
- Schedule management
- Schedule exceptions / holidays
- Booking management
- Payment management
- Website CMS
- WhatsApp templates
- Notification rules
- Clinic / booking / payment rules
- User and role management
- Audit logs
- General settings

## 11. CMS requirements

Admin dapat:
- Mengedit teks homepage.
- Mengganti banner dan gambar.
- Mengelola halaman informasi.
- Mengelola FAQ.
- Publish/unpublish halaman.
- Mengelola metadata SEO dasar.

CMS harus membatasi HTML berbahaya dan melakukan sanitasi konten.

## 12. Success metrics

- Pasien dapat menyelesaikan booking tanpa bantuan admin.
- Tidak ada double booking untuk slot yang sama.
- Payment status hanya berubah dari webhook yang tervalidasi atau proses admin yang sah.
- Notifikasi tidak terkirim ganda untuk event yang sama.
- Admin dapat mengubah aturan rutin tanpa deployment.
- Tidak ada akses lintas pasien melalui manipulasi ID.

## 13. MVP acceptance criteria

- Seluruh halaman utama dapat diakses pada desktop dan mobile.
- Admin dapat membuat layanan, dokter, jadwal, dan pengecualian jadwal.
- Pasien dapat melihat slot dan membuat booking.
- Dua request bersamaan tidak dapat mengambil slot yang sama.
- Pembayaran Sandbox dapat dibuat dan webhook diproses.
- Template WhatsApp dapat diedit dan pengiriman tercatat.
- Admin dapat mengubah booking/payment/notification rules.
- RLS dan role access diuji.
- Build, lint, typecheck, dan test lulus.
