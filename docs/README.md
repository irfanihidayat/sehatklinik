# SehatKlinik — Dokumentasi Project

Paket dokumentasi untuk membangun aplikasi **Clinic Management & Online Booking System** menggunakan Claude Code.

## Isi dokumentasi

| File | Kegunaan |
|---|---|
| `CLAUDE.md` | Aturan kerja permanen untuk Claude Code |
| `PRD.md` | Product Requirements Document |
| `TRD.md` | Technical Requirements Document |
| `DATABASE_ERD.md` | Desain database, relasi, constraint, dan RLS |
| `BOOKING_PAYMENT_RULES.md` | Aturan booking, slot, pembayaran, pembatalan |
| `WHATSAPP_CMS_RULES.md` | Notifikasi WhatsApp, CMS, dan pengaturan rules |
| `UI_UX_SPEC.md` | Spesifikasi layar berdasarkan visual board 17 layar |
| `IMPLEMENTATION_PLAN.md` | Urutan implementasi dan target satu hari |
| `CLAUDE_CODE_PROMPTS.md` | Prompt implementasi bertahap untuk Claude Code |
| `TESTING_DEPLOYMENT.md` | QA, security checklist, environment, dan deployment |

## Asumsi awal yang harus dikonfirmasi

Karena detail operasional klinik belum ditentukan, dokumentasi menggunakan asumsi berikut:

- Nama produk sementara: **SehatKlinik**.
- Jenis klinik: generik; layanan dan spesialisasi dapat dikonfigurasi.
- Model awal: satu klinik dengan satu dashboard, tetapi struktur data disiapkan agar dapat dikembangkan ke multi-cabang.
- Pembayaran: admin dapat memilih pembayaran penuh, DP, atau bayar di klinik.
- WhatsApp: provider dibuat dengan adapter; Fonnte dapat dipakai untuk implementasi awal dan WhatsApp Cloud API dapat ditambahkan.
- Zona waktu operasional: `Asia/Jakarta`.
- Payment gateway awal: Midtrans Sandbox.
- Belum termasuk rekam medis elektronik lengkap, resep, klaim BPJS, laboratorium, dan integrasi SATUSEHAT.

**Penting:** Target satu hari adalah target untuk MVP/demo yang fungsional, bukan jaminan sistem production klinik siap digunakan tanpa pengujian dan review keamanan.

## Cara menggunakan

1. Buat repository Next.js.
2. Salin seluruh file Markdown ini ke root repository atau folder `docs/`.
3. Buka project dengan Claude Code.
4. Minta Claude membaca `CLAUDE.md`, `PRD.md`, `TRD.md`, `DATABASE_ERD.md`, dan `UI_UX_SPEC.md`.
5. Jalankan prompt secara berurutan dari `CLAUDE_CODE_PROMPTS.md`.
6. Jangan lanjut ke fase berikutnya jika acceptance criteria fase sebelumnya belum terpenuhi.

## Prinsip implementasi

- Jangan membuat tombol atau fitur palsu.
- Jangan menganggap redirect pembayaran sebagai bukti pembayaran.
- Semua keputusan booking dan pembayaran divalidasi di server.
- Semua tabel sensitif harus dilindungi RLS.
- Jangan menyimpan secret di frontend atau repository.
- Gunakan data dummy hanya untuk seed/demo yang jelas diberi label.
- Jangan menyimpan diagnosis atau catatan medis jika belum ada kebutuhan, dasar hukum, dan kontrol akses yang memadai.
