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

## Status

- Fase 1 (fondasi & design system): selesai.
- **Belum ada autentikasi** — rute `/admin`, `/doctor`, `/patient` belum dilindungi dan hanya berisi placeholder tanpa data. Proteksi role dibuat di Fase 2.
# sehatklinik
