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
npm run test:notification # outbox WhatsApp: trigger, idempotensi, pengingat, klaim paralel, retry
npm run test:admin   # angka dashboard, bayar di klinik, akun nonaktif
npm run test:jobs    # penguncian job, kedaluwarsa idempotent, zona waktu pengingat
# E2E (Chrome terpasang): jalankan server BARU dulu (tes booking membuat katalog langsung via DB,
# sehingga server yang sudah lama berjalan bisa menyajikan katalog lama dari cache)
export E2E_CRON_SECRET="e2e-$(openssl rand -hex 16)"
# WHATSAPP_DRY_RUN=true WAJIB: data uji memakai nomor rekaan; tanpa ini pesan sungguhan akan terkirim.
npm run build && WHATSAPP_DRY_RUN=true CRON_SECRET="$E2E_CRON_SECRET" npx next start -p 3123 &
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
- Fase 7 (WhatsApp): selesai. Lihat bagian "Notifikasi WhatsApp" di bawah.
- Fase 8 (admin): selesai — dashboard (definisi angka di migration `20261201001300_admin_dashboard.sql`),
  aturan klinik, pembayaran, pasien, pengguna & role, audit log, pengaturan. Menu per role hanya tampilan;
  otorisasi tetap di server.
- Fase 9 (cron): selesai. Lihat bagian "Cron" di bawah.
- Fase 10 (audit & hardening): rate limiting, security headers/CSP, perbaikan open redirect, audit independen.
  Laporan lengkap, blocker go-live, dan langkah deploy: [`docs/LAPORAN_AKHIR.md`](docs/LAPORAN_AKHIR.md).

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

## Notifikasi WhatsApp

- Env: `WHATSAPP_PROVIDER=fonnte`, `WHATSAPP_API_TOKEN` (server-only), `WHATSAPP_API_URL` (opsional,
  default `https://api.fonnte.com`). **Tanpa token = mode simulasi**: pesan tidak dikirim dan log
  berstatus "Simulasi (tidak dikirim)". `WHATSAPP_DRY_RUN=true` memaksa simulasi walau token ada
  (wajib untuk server pengujian).
- Outbox: trigger database mengantrekan notifikasi pada transaksi yang sama dengan perubahan booking/
  pembayaran (idempotency key unik). Worker memproses setelah respons (`after()`) dan lewat cron.
- Cron: `GET|POST /api/cron/notifications` dengan header `Authorization: Bearer $CRON_SECRET`
  (min. 16 karakter). Wajib dijadwalkan (mis. tiap 5 menit) agar pengingat H-1/hari H terkirim.
- "Diterima provider" berarti pesan masuk antrean Fonnte, bukan bukti diterima di ponsel pasien.
- Provider lain (WhatsApp Cloud API) belum diimplementasikan.

## Cron

| Endpoint | Fungsi | Jadwal disarankan |
|---|---|---|
| `/api/cron/booking-expiration` | Rekonsiliasi pembayaran tertunda ke Midtrans (Get Status), lalu kedaluwarsakan booking belum dibayar | tiap 5 menit |
| `/api/cron/appointment-reminders` | Kirim notifikasi jatuh tempo (pengingat H-1 & hari H, retry) | tiap 5 menit |

- Header wajib: `Authorization: Bearer $CRON_SECRET` (GET atau POST).
- Aman dijalankan berulang/bersamaan: satu run per job (dijaga database), pemanggilan tumpang tindih
  dicatat `SKIPPED`, run macet > 15 menit ditandai `FAILED`. Riwayat & status di **Admin → Pengaturan**.
- Lokal: `npm run cron:dev` (memanggil kedua endpoint tiap 60 detik ke `NEXT_PUBLIC_APP_URL`).
- Production — pilih salah satu:
  - **Vercel Cron**: hanya paket Pro yang mendukung jadwal per 5 menit (Hobby: maksimal sekali sehari — tidak cukup
    untuk pengingat). Vercel otomatis mengirim `Authorization: Bearer $CRON_SECRET`.
  - **Supabase `pg_cron` + `pg_net`** memanggil URL production dengan secret dari Supabase Vault.
  - **Penjadwal eksternal** (mis. GitHub Actions terjadwal, cron-job.org) dengan header yang sama.
