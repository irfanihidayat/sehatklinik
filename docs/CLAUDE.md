# CLAUDE.md — SehatKlinik

## Project mission

Bangun aplikasi web **Clinic Management & Online Booking System** yang memungkinkan pasien melihat layanan, memilih dokter dan jadwal, membuat booking, membayar, serta menerima notifikasi WhatsApp. Admin mengelola pasien, dokter, layanan, jadwal, booking, pembayaran, konten website, template notifikasi, dan aturan operasional.

Dokumen acuan:
- `PRD.md`
- `TRD.md`
- `DATABASE_ERD.md`
- `BOOKING_PAYMENT_RULES.md`
- `WHATSAPP_CMS_RULES.md`
- `UI_UX_SPEC.md`
- `IMPLEMENTATION_PLAN.md`
- `TESTING_DEPLOYMENT.md`

## Non-negotiable engineering rules

1. Baca dokumentasi sebelum mengubah arsitektur.
2. Periksa repository dan kondisi implementasi sebelum membuat atau mengubah file.
3. Jangan menghapus fitur yang sudah ada tanpa alasan dan persetujuan.
4. Jangan membuat UI-only feature untuk kebutuhan yang dinyatakan harus berfungsi.
5. Semua validasi bisnis penting wajib dilakukan di server.
6. Jangan mempercayai nilai harga, role, status pembayaran, atau ketersediaan slot dari browser.
7. Jangan expose `SUPABASE_SERVICE_ROLE_KEY`, Midtrans Server Key, atau token WhatsApp.
8. Terapkan RLS pada tabel yang dapat diakses melalui Supabase API.
9. Gunakan least privilege dan validasi role di server.
10. Gunakan transaksi database atau fungsi SQL atomik untuk membuat booking.
11. Webhook harus diverifikasi, idempotent, dan memiliki event log.
12. Jangan mengirim notifikasi sebelum perubahan status berhasil disimpan.
13. Jangan menyimpan data kesehatan sensitif yang tidak diperlukan.
14. Jangan menyatakan pekerjaan selesai jika build/test belum dijalankan.
15. Jangan mengarang kredensial, endpoint, hasil test, atau keberhasilan integrasi.

## Preferred stack

- Next.js App Router
- TypeScript strict mode
- Tailwind CSS
- shadcn/ui
- Supabase PostgreSQL, Auth, Storage
- Zod
- Midtrans Snap
- WhatsApp provider adapter (Fonnte / WhatsApp Cloud API)
- Vercel deployment

Gunakan versi package yang kompatibel dan stabil pada saat implementasi. Jangan memasang dependency yang tidak diperlukan.

## Architecture guidelines

- Server Components sebagai default.
- Client Components hanya untuk interaksi browser.
- Pisahkan UI, domain/business logic, data access, dan integration adapters.
- Gunakan route handlers untuk webhook dan endpoint eksternal.
- Validasi input dengan Zod di server.
- Gunakan typed database access.
- Gunakan database migrations yang tersimpan di repository.
- Gunakan pagination untuk tabel besar.
- Gunakan audit log untuk tindakan administratif penting.
- Simpan tanggal/waktu dengan strategi timezone yang konsisten; tampilkan waktu klinik dalam `Asia/Jakarta`.

## Suggested project structure

```text
src/
  app/
    (public)/
    (auth)/
    patient/
    admin/
    doctor/
    api/
      webhooks/
  components/
    ui/
    layout/
    booking/
    admin/
  features/
    auth/
    patients/
    doctors/
    services/
    schedules/
    bookings/
    payments/
    notifications/
    cms/
    settings/
  lib/
    supabase/
    validations/
    permissions/
    utils/
  server/
    services/
    repositories/
    integrations/
      payment/
      whatsapp/
  types/
supabase/
  migrations/
  seed.sql
docs/
```

Struktur boleh disesuaikan bila repository membutuhkan pola yang lebih tepat. Hindari abstraksi berlebihan.

## Roles

- `ADMIN`
- `RECEPTIONIST`
- `DOCTOR`
- `PATIENT`

Role harus diverifikasi di server. Jangan hanya menyembunyikan menu berdasarkan role.

## Definition of done

Sebuah fitur hanya dianggap selesai jika:
- UI dan alur pengguna tersedia.
- Server-side validation tersedia.
- Authorization dan RLS sesuai.
- Loading, empty, error, dan success state ditangani.
- Audit log dibuat bila diperlukan.
- Test relevan lulus.
- Tidak ada secret yang terekspos.
- Dokumentasi konfigurasi diperbarui.

## Claude Code workflow

Pada awal setiap sesi:
1. Baca file dokumentasi.
2. Periksa `git status`.
3. Periksa struktur project dan package scripts.
4. Ringkas kondisi saat ini.
5. Implementasikan hanya fase yang diminta.
6. Jalankan lint, typecheck, test, dan build yang tersedia.
7. Laporkan file berubah, hasil verifikasi, risiko, dan pekerjaan tersisa.

Jangan mengubah `.env.local` atau menjalankan perintah destruktif tanpa menjelaskan dampaknya.
