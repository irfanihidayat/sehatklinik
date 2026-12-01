# Laporan Akhir — SehatKlinik (MVP)

Tanggal: 1 Desember 2026 · Status: **MVP lengkap & teruji; BELUM siap production** (lihat §5).

## 1. Fitur selesai (Fase 1–10)

| Area | Isi |
|---|---|
| Fondasi | Next.js 16 (App Router, Cache Components), TypeScript strict, Tailwind 4, design system, layout publik/pasien/admin/dokter, responsif |
| Auth & RLS | Supabase Auth (masuk, daftar, lupa/reset kata sandi, konfirmasi email), 4 role, RLS di semua tabel, grant eksplisit least-privilege, role hanya dari `app_metadata` |
| Website & CMS | Beranda, layanan, dokter, FAQ, kontak, halaman informasi; CMS (halaman draf/terbit, FAQ, hero + gambar, info klinik, SEO); konten tanpa HTML (aman XSS by design); cache publik + invalidasi |
| Katalog & jadwal | Dokter, layanan, penugasan, jadwal mingguan, pengecualian/libur (dokter & klinik), peringatan konflik; jadwal bentrok ditolak database |
| Booking | Slot dari satu fungsi SQL (jadwal, libur, durasi, aturan, WIB); `create_booking` atomik (advisory lock + exclusion constraint); batal, reschedule, transisi status per role; riwayat status |
| Pembayaran | Midtrans Snap (Sandbox), webhook ber-signature + Get Status, idempotent & aman urutan acak, validasi nominal, rekonsiliasi terjadwal, bayar di klinik, refund manual tercatat |
| WhatsApp | Outbox transaksional, 8 event termasuk pengingat H-1 & hari H, retry terbatas, template + variabel terdaftar, adapter Fonnte, mode simulasi/dry-run |
| Admin | Dashboard (definisi angka jelas), aturan klinik, pembayaran, pasien (walk-in), pengguna & role, audit log, pengaturan/status sistem, menu per role |
| Job | `/api/cron/booking-expiration`, `/api/cron/appointment-reminders`; satu run per job, pemulihan run macet, riwayat di Pengaturan |
| Keamanan (Fase 10) | Rate limiting (login, daftar, reset, booking, pembayaran, ketersediaan), security headers + CSP, perbaikan open redirect, audit independen |

## 2. Hasil verifikasi (1 Des 2026)

| Perintah | Hasil |
|---|---|
| `npm run build` / `typecheck` / `lint` | lulus / 0 error / 0 masalah |
| `test:unit` | 53/53 |
| `test:rls` | 47/47 |
| `test:booking` (termasuk 8 request bersamaan pada slot sama) | 28/28 |
| `test:payment` | 13/13 |
| `test:notification` | 12/12 |
| `test:admin` | 4/4 |
| `test:jobs` | 5/5 |
| `test:e2e` (Chrome, server dry-run, termasuk live Midtrans Sandbox) | 32/32 |
| `npm audit --omit=dev` | 0 kerentanan |

Catatan jujur: satu tes E2E booking (Fase 5) pernah gagal sekali saat suite penuh (Fase 7) dan tidak terulang
pada 6+ run berikutnya; penyebabnya tidak tertangkap.

## 3. Audit keamanan (TESTING_DEPLOYMENT.md §4)

Audit independen (reviewer terpisah): **0 critical, 0 high, 1 medium, 3 low**.

| Temuan | Status |
|---|---|
| M1 Open redirect `next` di `/auth/confirm` (tab/newline lolos) — direproduksi | **Diperbaiki**: buang karakter kontrol, cek origin, allow-list tujuan; diuji |
| L1 Tautan email dibentuk dari header Host bila `NEXT_PUBLIC_APP_URL` kosong | **Diperbaiki**: wajib di production |
| L2 Pesan error gateway dicatat di log | Diterima: hanya pesan validasi Midtrans, tanpa header/secret |
| L3 Pasien dapat mengubah nomor HP sendiri (tujuan WhatsApp) via API | Diterima untuk MVP (belum ada UI profil); pertimbangkan verifikasi ulang |
| S1 Dokter dapat membaca data pasien yang pernah ia tangani | Sesuai desain; tinjau kebijakan minimisasi data |
| S2 Pastikan schema `private` tidak diekspos API | Default Supabase hanya `public`; periksa di dashboard |
| Rate limiting & security headers | **Ditambahkan** dan diverifikasi (429 setelah batas, CSP tanpa pelanggaran, Snap tetap berfungsi) |

Checklist: RLS ✓ (diuji per role) · secret server-only ✓ · otorisasi server ✓ · IDOR ✓ · validasi input ✓ ·
sanitasi konten ✓ · rate limit ✓ · signature webhook ✓ · secret cron ✓ · validasi upload ✓ · log tanpa data
sensitif ✓ · audit log ✓ · kebijakan privasi & retensi ✗ (konten belum ditulis).

## 4. Konfigurasi yang dibutuhkan

| Variabel | Keterangan |
|---|---|
| `NEXT_PUBLIC_APP_URL` | URL production (wajib; dipakai tautan email & callback) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Project Supabase **production terpisah** |
| `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_IS_PRODUCTION` | Sandbox dulu; production setelah aktivasi merchant |
| `WHATSAPP_PROVIDER`, `WHATSAPP_API_TOKEN`, (`WHATSAPP_API_URL`) | Fonnte |
| `CRON_SECRET` | ≥ 16 karakter acak |
| `WHATSAPP_DRY_RUN` | **Hanya** untuk server pengujian |

## 5. Belum selesai / risiko (blocker go-live)

1. **Project Supabase production terpisah** belum dibuat; project saat ini dipakai untuk pengembangan & tes otomatis.
2. **Penjadwal cron production** belum aktif (Vercel Cron Pro / Supabase pg_cron / eksternal).
3. **Midtrans production**: aktivasi merchant, verifikasi base URL Get Status production, Payment Notification URL.
4. **Supabase Auth**: Redirect URLs (exact), SMTP sendiri untuk email konfirmasi/reset, kebijakan kata sandi.
5. **Autentikasi kuat untuk admin** (MFA) belum diimplementasikan (go-live gate TESTING_DEPLOYMENT §6).
6. **Konten hukum**: kebijakan privasi, syarat & ketentuan, alur persetujuan/opt-in WhatsApp pasien.
7. **Data demo** `[DEMO]` (2 dokter, 2 layanan) harus dihapus/diganti.
8. Backup & pemulihan, retensi log, monitoring error (mis. Sentry) belum diatur.
9. Fitur belum ada: halaman profil pasien, booking oleh staf dari UI, rich text CMS, status pengiriman WhatsApp
   (webhook Fonnte), refund otomatis gateway, kapasitas > 1 pasien per slot, export CSV.

## 6. Langkah deploy (ringkas)

1. **Supabase (production)**: buat project → `npx supabase link --project-ref <prod>` → `npm run db:push`
   (tanpa seed demo, atau hapus data `[DEMO]`) → Auth: Site URL & Redirect URLs `https://<domain>/auth/confirm`,
   SMTP → buat admin: `npm run create-staff -- <email> ADMIN "<Nama>"`.
2. **Vercel**: import repo GitHub → set env §4 (Production) → deploy Preview, uji, lalu Production.
3. **Midtrans**: Payment Notification URL `https://<domain>/api/webhooks/midtrans`; uji transaksi Sandbox di
   preview; pindah production setelah aktivasi & uji ulang.
4. **Cron**: jadwalkan kedua endpoint tiap 5 menit dengan `Authorization: Bearer $CRON_SECRET`; pantau di
   Admin → Pengaturan.
5. **WhatsApp**: Tes koneksi & kirim uji dari Admin → WhatsApp.
6. **Smoke test**: daftar pasien → booking → bayar (Sandbox) → notifikasi → admin check-in → selesai.
