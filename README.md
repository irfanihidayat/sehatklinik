# SehatKlinik

Clinic Management & Online Booking System. Dokumentasi lengkap ada di [`docs/`](docs/README.md).

## Stack

Next.js 16.4 (App Router, `cacheComponents`), React 19.3, TypeScript strict, Tailwind CSS 4.
Rencana: Supabase (Fase 2), Midtrans Sandbox (Fase 6), WhatsApp adapter (Fase 7).

## Menjalankan lokal

```bash
npm install
cp .env.example .env.local   # isi nilai saat fase terkait dimulai
npm run dev                  # http://localhost:3000
```

## Verifikasi

```bash
npm run build        # juga menghasilkan route types untuk typecheck
npx tsc --noEmit
npm run lint
npm run test:unit    # logika murni (parser konten, validasi)
npm run test:rls     # RLS terhadap database sungguhan
npm run test:booking # booking engine: slot, concurrency, expire, batal, reschedule, transisi
npm run test:payment # status pembayaran: idempotensi, urutan acak, nominal, refund manual
# E2E (Chrome terpasang): jalankan server BARU dulu (tes booking membuat katalog langsung via DB,
# sehingga server yang sudah lama berjalan bisa menyajikan katalog lama dari cache)
npm run build && npx next start -p 3123 &
npm run test:e2e
```

> `npx tsc --noEmit` membutuhkan route types dari `next build`/`next dev` (`LayoutProps<"/admin">` dll.).

## Struktur

```text
src/
  app/
    page.tsx            Homepage (memakai PublicShell)
    (public)/           Halaman publik: layanan, dokter, tentang, faq, kontak, legal
    (auth)/masuk/       Login (dinonaktifkan sampai Fase 2)
    admin/  doctor/     Dashboard dengan sidebar + drawer mobile
    patient/            Portal pasien dengan bottom navigation mobile
  components/
    ui/                 Button, Card, Badge, StatusBadge, Form, Table, Alert, Dialog, Skeleton, EmptyState, PageHeader
    layout/             Header/footer publik, DashboardShell, PatientShell, NavLink
  config/site.ts        Definisi navigasi (modul yang belum ada ditandai "Segera")
  lib/utils.ts          cn(), CLINIC_TIMEZONE
```

## Database (Supabase)

```bash
npx supabase login                       # sekali, di terminal biasa (butuh TTY)
npx supabase link --project-ref <ref>    # sekali
npm run db:push      # terapkan migrations + seed ke project ter-link
npm run db:types     # regenerasi src/types/database.ts
npm run test:rls     # uji RLS dengan user per role (membuat & menghapus data uji)
npm run create-staff -- admin@klinik.id ADMIN "Nama Admin"   # buat akun staf
```

Role disimpan di `profiles.role` dan hanya ditentukan lewat `app_metadata.app_role` (service role).
Signup publik selalu menjadi `PATIENT`.

## Status

- Fase 1 (fondasi & design system): selesai.
- Fase 2 (schema, auth, RLS): selesai.
- Fase 3 (website publik & CMS): selesai. Konten CMS memakai format teks sederhana
  (`## judul`, `- daftar`) yang dirender sebagai elemen React — tidak ada HTML dari CMS.
  Gambar disimpan di bucket Supabase `public-media` (hanya ADMIN yang dapat upload).
- Fase 4 (dokter, layanan, jadwal): selesai. Jadwal mingguan yang tumpang tindih ditolak oleh
  exclusion constraint database. Dokter/layanan tidak dihapus, hanya dinonaktifkan.
  Semantik `schedule_exceptions` didokumentasikan di migration `20261201000600_schedules.sql`.
- Fase 5 (booking engine): selesai. Slot dihitung oleh satu fungsi SQL (`private.compute_slots`) yang
  dipakai untuk tampilan maupun validasi; `create_booking` atomik (advisory lock per dokter + exclusion
  constraint).
- Fase 6 (Midtrans Sandbox): selesai. Lihat bagian "Pembayaran" di bawah.

## Pembayaran (Midtrans)

- Env: `MIDTRANS_SERVER_KEY` (server-only), `MIDTRANS_CLIENT_KEY`, `MIDTRANS_IS_PRODUCTION=false`.
  Mode sandbox menolak key yang tidak berawalan `SB-`.
- Webhook: `POST /api/webhooks/midtrans`. Daftarkan di Dashboard Midtrans → Settings → Configuration →
  *Payment Notification URL* = `https://<domain>/api/webhooks/midtrans`. Midtrans tidak dapat mengirim ke
  `localhost`; saat pengembangan lokal status disinkronkan lewat Get Status API ketika pasien kembali dari Snap.
- Alur: signature diverifikasi (SHA512, `gross_amount` persis seperti dikirim) → status diambil dari
  Get Status API → `apply_payment_status` (idempotent, aman urutan acak, validasi nominal).
  Redirect browser tidak pernah dianggap bukti pembayaran.
- Refund: hanya pencatatan refund manual oleh ADMIN (tidak memanggil API refund gateway).
- Sebelum production: verifikasi base URL Get Status production (`https://api.midtrans.com` belum
  terkonfirmasi di dokumentasi yang dibaca) dan uji ulang end-to-end.
