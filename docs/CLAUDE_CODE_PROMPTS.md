# Claude Code — Implementation Prompts
## SehatKlinik

Jalankan prompt satu per satu. Sebelum setiap fase, minta Claude membaca `CLAUDE.md` dan dokumen terkait. Jangan lanjut sebelum acceptance criteria terpenuhi.

---

## Prompt 0 — Project reconnaissance

```text
Baca CLAUDE.md dan seluruh dokumen project yang relevan.
Periksa repository, git status, package.json, struktur folder, environment example,
database migrations, dan fitur yang sudah ada.

Jangan langsung mengubah file. Laporkan:
1. Kondisi project saat ini.
2. Fitur yang sudah ada.
3. Fitur yang belum ada.
4. Risiko konflik atau breaking changes.
5. Rencana implementasi berdasarkan IMPLEMENTATION_PLAN.md.

Jika repository kosong, usulkan struktur awal. Tunggu instruksi fase berikutnya.
```

## Prompt 1 — Foundation and design system

```text
Implementasikan fondasi SehatKlinik sesuai CLAUDE.md, PRD.md, TRD.md, dan UI_UX_SPEC.md.

Gunakan Next.js App Router, TypeScript strict, Tailwind, dan shadcn/ui.
Buat layout publik, layout auth, layout patient, dan layout admin.
Bangun design tokens, typography, buttons, inputs, cards, badges, dialogs,
tables, navigation, responsive sidebar, loading/error/empty states.

Jangan membuat semua fitur menjadi mock UI. Untuk halaman yang backend-nya
belum dibuat, beri placeholder yang jelas dan jangan tampilkan aksi palsu.

Buat README awal dan .env.example. Jangan menulis secret.
Jalankan lint, typecheck, dan build. Laporkan hasil sebenarnya.
```

## Prompt 2 — Supabase schema, auth, RLS

```text
Implementasikan database dan authentication sesuai DATABASE_ERD.md dan TRD.md.

Buat SQL migrations untuk seluruh tabel MVP, enum, foreign keys, indexes,
constraints, dan fungsi database yang diperlukan. Buat seed data development
yang diberi label demo.

Implementasikan Supabase Auth, protected routes, server-side role checks,
dan role ADMIN, RECEPTIONIST, DOCTOR, PATIENT.

Terapkan RLS pada seluruh tabel yang terekspos. Pastikan patient tidak dapat
membaca data pasien lain, mengubah payment status, atau mengubah booking status
secara langsung. Jangan expose service role key.

Uji akses menggunakan role berbeda. Jalankan migrations, typecheck, lint,
dan test. Jangan melanjutkan jika RLS belum diverifikasi.
```

## Prompt 3 — Public website and CMS

```text
Implementasikan public website sesuai UI_UX_SPEC.md: homepage, services,
service detail, doctors, doctor detail, about, FAQ, contact, terms, privacy.

Implementasikan CMS admin untuk halaman, homepage sections, FAQ, gambar,
metadata SEO, draft/publish. Simpan data ke Supabase dan gunakan Storage
dengan policy upload yang aman.

Sanitize konten rich text. Public website hanya menampilkan konten published,
dokter aktif, dan layanan aktif. Jangan membuat testimonial atau kredensial
dokter palsu.

Pastikan perubahan CMS terlihat pada website setelah publish/cache invalidation.
Uji CRUD dan responsive layout.
```

## Prompt 4 — Doctors, services, schedules

```text
Implementasikan manajemen dokter, layanan, doctor_services, jadwal mingguan,
dan schedule exceptions sesuai DATABASE_ERD.md.

Admin dapat membuat, mengubah, mengaktifkan/nonaktifkan dokter dan layanan.
Admin dapat mengatur hari, jam, interval, serta hari libur/perubahan jadwal.
Validasi jam mulai lebih awal dari jam selesai, interval valid, dan relasi dokter
dengan layanan.

Buat UI schedule management yang mudah dipakai. Uji kasus dokter tidak aktif,
layanan tidak ditangani dokter, jadwal libur, dan jadwal yang berubah.
```

## Prompt 5 — Booking engine

```text
Implementasikan booking engine sesuai BOOKING_PAYMENT_RULES.md.

Buat availability service yang menghitung slot dari jadwal dokter, durasi
layanan, exceptions, existing active bookings, booking window, dan timezone
Asia/Jakarta.

Buat create booking server-side yang memvalidasi ulang seluruh data dan
membuat booking secara atomik di PostgreSQL. Cegah dua request bersamaan
mengambil slot yang sama. Jangan mengandalkan pengecekan frontend.

Buat booking flow pasien, booking detail, status timeline, dan admin booking
management. Harga harus berasal dari database dan disimpan sebagai snapshot.

Buat concurrency test untuk double booking dan test untuk slot di luar jadwal.
```

## Prompt 6 — Midtrans Sandbox

```text
Implementasikan Midtrans Snap sesuai TRD.md dan BOOKING_PAYMENT_RULES.md.

Gunakan Server Key hanya di server. Buat transaksi berdasarkan amount yang
dihitung server dari booking dan payment rules. Simpan gateway order ID dan
payment event.

Buat webhook handler dengan signature verification sesuai dokumentasi resmi
Midtrans yang berlaku. Validasi order ID, amount, currency, dan status.
Implementasikan idempotency, duplicate event protection, serta penanganan
status settlement, capture, pending, expire, cancel, dan deny sesuai aturan.

Jangan pernah menandai pembayaran berhasil dari redirect frontend.
Gunakan Sandbox. Jika credentials belum ada, implementasikan adapter dan
test mock tanpa mengklaim integrasi live berhasil.

Uji webhook valid, invalid, duplikat, dan out-of-order.
```

## Prompt 7 — WhatsApp integration

```text
Implementasikan WhatsApp provider adapter sesuai WHATSAPP_CMS_RULES.md.

Dukung provider yang dipilih melalui environment configuration. Jangan
mengarang endpoint; periksa dokumentasi provider yang tersedia. Buat template
manager, variable validation, preview, notification outbox, logs, bounded
retry, dan idempotency.

Tambahkan event booking created, payment instruction, payment success,
booking confirmed, cancellation, reschedule, dan appointment reminders.

Buat test mode jika token belum tersedia. Jangan tampilkan token di browser.
Jangan menyatakan pesan terkirim jika provider belum merespons sukses.
```

## Prompt 8 — Admin dashboard and rules

```text
Implementasikan dashboard admin sesuai UI_UX_SPEC.md.

Buat ringkasan booking, appointment hari ini, pending payment, dan revenue
dengan definisi angka yang jelas. Buat modul patient, doctor, service, schedule,
booking, payment, notification, CMS, user, settings, rules, dan audit logs.

Semua CRUD harus terhubung ke database. Buat filter, pagination, detail view,
form validation, confirmation dialog, dan status badges.

Buat pengaturan Booking Rules, Payment Rules, Cancellation/Reschedule Rules,
Notification Rules, dan Clinic Settings. Validasi schema di server; jangan
menerima arbitrary executable values.

Pastikan setiap aksi memiliki authorization check dan audit log yang sesuai.
```

## Prompt 9 — Scheduled jobs and reminders

```text
Implementasikan cron jobs untuk unpaid booking expiration dan appointment
reminders sesuai TRD.md.

Gunakan CRON_SECRET untuk proteksi endpoint. Jobs harus idempotent, aman
dijalankan berulang, memproses record secara atomik, dan tidak mengirim
notifikasi ganda.

Buat logging hasil job, retry terbatas, dan mekanisme observasi kegagalan.
Uji timezone Asia/Jakarta, H-1, same-day reminder, dan booking yang sudah
cancelled/completed.
```

## Prompt 10 — Final audit and deployment

```text
Lakukan audit final berdasarkan TESTING_DEPLOYMENT.md.

Jalankan:
- lint
- typecheck
- unit tests
- integration tests
- booking concurrency tests
- RLS/authorization tests
- webhook tests
- production build

Periksa security: IDOR, privilege escalation, RLS, XSS, injection, secret
exposure, webhook spoofing, cron abuse, rate limiting, file upload, dan
sensitive data leakage.

Perbaiki bug yang ditemukan. Jangan menyembunyikan test yang gagal.
Buat laporan fitur selesai, belum selesai, risiko, konfigurasi yang dibutuhkan,
hasil test, dan langkah deploy Vercel/Supabase.

Jangan mengklaim production-ready jika ada blocker keamanan atau integrasi.
```

---

## Prompt untuk memulai setiap sesi lanjutan

```text
Baca CLAUDE.md dan dokumentasi project. Periksa git status dan implementasi
terakhir. Ringkas kondisi aktual, lalu lanjutkan hanya pekerjaan yang saya minta.
Jangan menghapus fitur yang sudah berjalan. Setelah perubahan, jalankan test
yang relevan dan laporkan hasilnya secara jujur.
```
