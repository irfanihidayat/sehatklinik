# Draft Video Marketing SehatinYuk (Remotion)

Dua video dari satu set aset:

| # | Video | Durasi | Rasio | Tujuan |
|---|---|---|---|---|
| A | **Video Profil** | 60 dtk | 16:9 (1920×1080) | Presentasi klien, website, YouTube, pitching |
| B | **Video Penawaran** | 30 dtk | 9:16 (1080×1920) | Instagram Reels, TikTok, Status WhatsApp |

Remotion: 30 fps → 60 dtk = 1800 frame, 30 dtk = 900 frame.

> Semua klaim di naskah sesuai fitur yang sudah ada di aplikasi. Angka harga, jumlah klinik, dan testimoni **sengaja dikosongkan** (`[ISI]`). Jangan isi dengan data karangan.

---

## Identitas visual

- **Warna:** hijau primer dan hijau tua (`primary` / `primary-deep` dari `globals.css`), mint `#e3f5ec` untuk latar, putih untuk kartu.
- **Logo:** `src/components/layout/logo.tsx` (gelembung chat, hati, dan plus). Ekspor ke SVG untuk Remotion.
- **Font:** samakan dengan aplikasi. Judul tebal (extrabold, tracking rapat).
- **Tagline:** "Sehat Hari Ini, Lebih Baik Besok"
- **Gaya gerak:** tenang dan bersih. Pakai `spring()` untuk kartu yang muncul. Screenshot ditampilkan di dalam bingkai HP/laptop dengan zoom pelan (Ken Burns).
- **Musik:** instrumental korporat yang ringan dan bebas royalti (mis. dari YouTube Audio Library).

---

## A. Video Profil (60 dtk, 16:9)

| Scene | Waktu (frame) | Visual | Teks di layar | Voice-over |
|---|---|---|---|---|
| 1. Hook | 0–4 dtk (0–120) | Ruang tunggu klinik penuh (stok foto), lalu jam berputar cepat | **Antre lama? Telepon tak diangkat?** | "Pasien antre berjam-jam, telepon klinik tak pernah sepi, jadwal dokter dicatat manual…" |
| 2. Masalah | 4–9 dtk (120–270) | Tiga kartu masalah muncul berurutan: buku jadwal, chat WA menumpuk, pasien tidak datang | Jadwal manual · Chat menumpuk · Pasien tidak datang | "…dan pasien yang sudah booking justru tidak datang." |
| 3. Perkenalan | 9–14 dtk (270–420) | Logo SehatinYuk muncul dengan spring di latar mint | **SehatinYuk**<br>Booking klinik online, rapi dari awal sampai akhir | "Kenalkan, SehatinYuk: sistem booking online untuk klinik Anda." |
| 4. Beranda | 14–20 dtk (420–600) | Screen recording beranda di laptop dan HP berdampingan | Tampil profesional di desktop & mobile | "Klinik Anda punya website modern yang nyaman dibuka di HP maupun laptop." |
| 5. Booking | 20–30 dtk (600–900) | Alur wizard: pilih layanan → dokter → jam (slot picker) → data pasien | Pilih layanan → dokter → jam<br>**Selesai dalam hitungan menit** | "Pasien memilih layanan, dokter, dan jam yang masih kosong. Tanpa telepon, tanpa antre." |
| 6. Login & bayar | 30–36 dtk (900–1080) | Tombol "Masuk dengan Google", lalu halaman pembayaran Midtrans | Daftar 1 klik dengan Google<br>Bayar online via Midtrans | "Daftar cukup satu klik dengan akun Google, dan pembayaran online langsung terverifikasi." |
| 7. Pengingat WA | 36–41 dtk (1080–1230) | Mockup notifikasi WhatsApp di HP | Pengingat otomatis via WhatsApp | "Pengingat jadwal terkirim otomatis lewat WhatsApp, jadi pasien tidak lupa datang." |
| 8. Dashboard admin | 41–50 dtk (1230–1500) | Dashboard admin; toggle tabel/kartu; pilih semua dan aksi massal | Kelola booking, dokter, jadwal & pembayaran dalam satu dashboard | "Di belakang layar, staf mengelola booking, jadwal dokter, pasien, dan pembayaran dari satu dashboard." |
| 9. CMS | 50–54 dtk (1500–1620) | Editor CMS beranda: upload gambar hero | Ubah konten website sendiri, tanpa programmer | "Konten website pun bisa Anda ubah sendiri." |
| 10. CTA | 54–60 dtk (1620–1800) | Logo, tagline, kontak, QR ke demo | **Coba demo gratis**<br>sehatklinik-theta.vercel.app<br>WA: `[ISI]` | "SehatinYuk. Sehat hari ini, lebih baik besok. Hubungi kami untuk demo gratis." |

---

## B. Video Penawaran (30 dtk, 9:16)

| Scene | Waktu (frame) | Visual | Teks di layar | Voice-over |
|---|---|---|---|---|
| 1. Hook | 0–3 dtk (0–90) | Teks besar dengan efek kinetic typography | **Pemilik klinik, stop catat jadwal manual!** | "Pemilik klinik, masih catat jadwal manual?" |
| 2. Solusi | 3–8 dtk (90–240) | Logo, lalu HP dengan alur booking | Klinik Anda bisa terima booking online 24 jam | "Dengan SehatinYuk, pasien bisa booking kapan saja, 24 jam." |
| 3. Fitur | 8–18 dtk (240–540) | Empat ikon fitur, tiap ikon tampil sekitar 2,5 dtk | ✅ Booking & pilih jam online<br>✅ Bayar online (Midtrans)<br>✅ Pengingat WhatsApp otomatis<br>✅ Dashboard admin + CMS | Bacakan keempat fitur dengan singkat |
| 4. Penawaran | 18–25 dtk (540–750) | Kartu harga dengan badge promo | Paket `[ISI NAMA]`<br>Mulai **Rp `[ISI]`**/bulan<br>Setup `[ISI]` · Domain & branding klinik Anda | "Mulai dari Rp [ISI] per bulan, sudah termasuk website dengan nama klinik Anda sendiri." |
| 5. CTA | 25–30 dtk (750–900) | Tombol WA berdenyut dan QR | **Chat sekarang untuk demo gratis**<br>WA `[ISI]` | "Chat kami sekarang, demo gratis!" |

**Isi penawaran yang perlu Anda tentukan:**
- Model harga: langganan bulanan, atau beli putus plus biaya maintenance.
- Yang termasuk paket: setup, domain custom, branding (logo dan warna klinik), pelatihan staf, kuota WhatsApp.
- Promo: misalnya diskon untuk klien pertama atau gratis setup. Pakai batas waktu yang nyata saja.

---

## Struktur project Remotion

```
sehatinyuk-video/
├─ src/
│  ├─ Root.tsx            # daftarkan <Composition> Profil (1920x1080, 1800f) & Penawaran (1080x1920, 900f)
│  ├─ theme.ts            # warna & font, disalin dari globals.css
│  ├─ components/
│  │  ├─ Logo.tsx         # port dari src/components/layout/logo.tsx
│  │  ├─ DeviceFrame.tsx  # bingkai laptop/HP + <OffthreadVideo>/<Img>
│  │  ├─ FeatureCard.tsx  # ikon lucide-react + teks, animasi spring
│  │  ├─ Caption.tsx      # teks animasi (fade/slide per kata)
│  │  └─ PriceCard.tsx
│  ├─ profil/Profil.tsx       # <Series> berisi 10 scene di atas
│  └─ penawaran/Penawaran.tsx # <Series> berisi 5 scene
└─ public/
   ├─ rec/   # screen recording: beranda, booking, admin, cms (mp4)
   ├─ img/   # stok foto (Pexels), logo.svg
   └─ audio/ # musik + voice-over
```

## Aset yang perlu direkam

Rekam dari produksi dengan resolusi 1920×1080 untuk desktop dan 390×844 untuk mobile. Pakai data contoh, jangan data pasien asli.

1. Beranda: scroll pelan, versi desktop dan mobile.
2. Booking: wizard lengkap dari pilih layanan sampai halaman konfirmasi.
3. Tombol "Masuk dengan Google". Potong sebelum email akun terlihat.
4. Halaman pembayaran Midtrans dalam mode **sandbox**.
5. Admin: dashboard, daftar booking (toggle tabel/kartu, select all, aksi massal), jadwal dokter.
6. CMS beranda: upload dan ganti gambar hero.
7. Notifikasi WhatsApp. Pakai mockup karena server tes berjalan dengan `WHATSAPP_DRY_RUN`.

Voice-over bisa direkam sendiri atau memakai TTS Bahasa Indonesia. Naskah VO di atas berdurasi sekitar 140 kata (60 dtk) dan 70 kata (30 dtk).
