-- SehatKlinik — seed KONTEN CONTOH untuk halaman publik: layanan, dokter, tentang, FAQ, kontak.
-- Idempotent (aman dijalankan ulang; tidak menimpa data yang sudah diubah admin).
--
-- PENTING: semua nama dokter, alamat, nomor telepon, dan email di bawah ini FIKTIF.
-- Ganti dengan data klinik sebenarnya (lewat Admin → CMS / Dokter / Layanan) sebelum go-live.
-- Nomor telepon memakai format contoh 0800-xxxx yang tidak dipakai pelanggan.
--
-- Jalankan: Supabase Dashboard → SQL Editor, atau
--   psql "$DATABASE_URL" -f supabase/seed_content.sql

-- ---------------------------------------------------------------------------
-- Layanan
-- ---------------------------------------------------------------------------
insert into public.services (name, slug, description, duration_minutes, price, sort_order) values
  ('Konsultasi Dokter Umum', 'konsultasi-dokter-umum',
   'Pemeriksaan dan konsultasi keluhan kesehatan umum seperti demam, batuk, pilek, sakit kepala, dan gangguan pencernaan. Termasuk pemeriksaan fisik dasar dan resep bila diperlukan.',
   30, 150000, 10),
  ('Konsultasi Dokter Anak', 'konsultasi-dokter-anak',
   'Pemeriksaan tumbuh kembang, keluhan kesehatan anak, serta konsultasi gizi dan imunisasi untuk bayi hingga remaja.',
   30, 250000, 20),
  ('Konsultasi Penyakit Dalam', 'konsultasi-penyakit-dalam',
   'Konsultasi dengan dokter spesialis penyakit dalam untuk hipertensi, diabetes, kolesterol, gangguan lambung, dan penyakit kronis lainnya.',
   30, 300000, 30),
  ('Medical Check-Up Dasar', 'medical-check-up-dasar',
   'Paket pemeriksaan kesehatan berkala: anamnesis, pemeriksaan fisik, tekanan darah, indeks massa tubuh, serta konsultasi hasil. Pemeriksaan laboratorium dikenakan biaya terpisah.',
   60, 350000, 40),
  ('Vaksinasi Dewasa', 'vaksinasi-dewasa',
   'Konsultasi dan pemberian vaksin untuk dewasa (mis. influenza, hepatitis B). Harga belum termasuk vaksin; ketersediaan vaksin dikonfirmasi saat kunjungan.',
   15, 100000, 50),
  ('Perawatan Luka', 'perawatan-luka',
   'Pembersihan, penjahitan ringan, dan penggantian balutan luka oleh dokter umum.',
   30, 175000, 60)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Dokter (FIKTIF) — UUID tetap agar idempotent
-- ---------------------------------------------------------------------------
insert into public.doctors (id, full_name, specialty, bio) values
  ('00000000-0000-4000-8000-00000000c001', 'dr. Rina Pratiwi', 'Dokter Umum',
   'Berpengalaman lebih dari 8 tahun menangani keluhan kesehatan umum dan keluarga. Mengutamakan penjelasan yang jelas agar pasien memahami kondisi dan pengobatannya.'),
  ('00000000-0000-4000-8000-00000000c002', 'dr. Andi Wijaya', 'Dokter Umum',
   'Menangani konsultasi umum, perawatan luka, dan pemeriksaan kesehatan berkala. Aktif dalam edukasi gaya hidup sehat dan pencegahan penyakit.'),
  ('00000000-0000-4000-8000-00000000c003', 'dr. Sari Kusuma, Sp.A', 'Spesialis Anak',
   'Dokter spesialis anak dengan perhatian khusus pada tumbuh kembang, gizi, dan imunisasi. Ramah anak dan terbiasa mendampingi orang tua baru.'),
  ('00000000-0000-4000-8000-00000000c004', 'dr. Budi Santoso, Sp.PD', 'Spesialis Penyakit Dalam',
   'Spesialis penyakit dalam yang berfokus pada pengelolaan hipertensi, diabetes, dan penyakit kronis, dengan pendekatan pemantauan jangka panjang.')
on conflict (id) do nothing;

-- Penugasan dokter ↔ layanan
insert into public.doctor_services (doctor_id, service_id)
select d.id::uuid, s.id
from (values
  ('00000000-0000-4000-8000-00000000c001', 'konsultasi-dokter-umum'),
  ('00000000-0000-4000-8000-00000000c001', 'medical-check-up-dasar'),
  ('00000000-0000-4000-8000-00000000c001', 'vaksinasi-dewasa'),
  ('00000000-0000-4000-8000-00000000c002', 'konsultasi-dokter-umum'),
  ('00000000-0000-4000-8000-00000000c002', 'perawatan-luka'),
  ('00000000-0000-4000-8000-00000000c002', 'medical-check-up-dasar'),
  ('00000000-0000-4000-8000-00000000c003', 'konsultasi-dokter-anak'),
  ('00000000-0000-4000-8000-00000000c004', 'konsultasi-penyakit-dalam'),
  ('00000000-0000-4000-8000-00000000c004', 'medical-check-up-dasar')
) as d(id, slug)
join public.services s on s.slug = d.slug
on conflict do nothing;

-- Jadwal mingguan (WIB). day_of_week: 0=Minggu … 6=Sabtu. Tidak bentrok antar baris per dokter.
insert into public.doctor_schedules (doctor_id, day_of_week, start_time, end_time, slot_interval_minutes)
select j.doctor_id::uuid, j.dow, j.start_time::time, j.end_time::time, 30
from (values
  -- dr. Rina: Senin–Jumat pagi
  ('00000000-0000-4000-8000-00000000c001', 1, '08:00', '12:00'),
  ('00000000-0000-4000-8000-00000000c001', 2, '08:00', '12:00'),
  ('00000000-0000-4000-8000-00000000c001', 3, '08:00', '12:00'),
  ('00000000-0000-4000-8000-00000000c001', 4, '08:00', '12:00'),
  ('00000000-0000-4000-8000-00000000c001', 5, '08:00', '12:00'),
  -- dr. Andi: Senin–Jumat sore, Sabtu pagi
  ('00000000-0000-4000-8000-00000000c002', 1, '15:00', '20:00'),
  ('00000000-0000-4000-8000-00000000c002', 2, '15:00', '20:00'),
  ('00000000-0000-4000-8000-00000000c002', 3, '15:00', '20:00'),
  ('00000000-0000-4000-8000-00000000c002', 4, '15:00', '20:00'),
  ('00000000-0000-4000-8000-00000000c002', 5, '15:00', '20:00'),
  ('00000000-0000-4000-8000-00000000c002', 6, '08:00', '13:00'),
  -- dr. Sari: Selasa, Kamis, Sabtu
  ('00000000-0000-4000-8000-00000000c003', 2, '09:00', '13:00'),
  ('00000000-0000-4000-8000-00000000c003', 4, '09:00', '13:00'),
  ('00000000-0000-4000-8000-00000000c003', 6, '09:00', '12:00'),
  -- dr. Budi: Senin, Rabu, Jumat sore
  ('00000000-0000-4000-8000-00000000c004', 1, '16:00', '19:00'),
  ('00000000-0000-4000-8000-00000000c004', 3, '16:00', '19:00'),
  ('00000000-0000-4000-8000-00000000c004', 5, '16:00', '19:00')
) as j(doctor_id, dow, start_time, end_time)
where not exists (
  select 1 from public.doctor_schedules x where x.doctor_id = j.doctor_id::uuid and x.day_of_week = j.dow
);

-- ---------------------------------------------------------------------------
-- Halaman Tentang (hanya diisi bila masih kosong)
-- ---------------------------------------------------------------------------
update public.site_pages
set status = 'PUBLISHED',
    meta_title = 'Tentang SehatKlinik',
    meta_description = 'Klinik pratama dengan dokter umum dan spesialis, booking janji temu online, dan pelayanan yang ramah.',
    content_json = jsonb_build_object('version', 1, 'source', $src$SehatKlinik adalah klinik pratama yang melayani pemeriksaan kesehatan umum, anak, dan penyakit dalam. Kami ingin berobat terasa lebih mudah: pilih dokter dan jadwal secara online, datang sesuai waktu, tanpa antre panjang.

## Visi
Menjadi klinik keluarga pilihan yang mudah diakses, terpercaya, dan mengutamakan kenyamanan pasien.

## Misi
- Memberikan pelayanan medis yang aman dan sesuai standar.
- Menjelaskan kondisi dan pengobatan dengan bahasa yang mudah dipahami.
- Memanfaatkan teknologi untuk mengurangi waktu tunggu.
- Menjaga kerahasiaan data dan rekam medis pasien.

## Mengapa memilih kami
- Booking online 24 jam dengan konfirmasi instan.
- Pengingat jadwal otomatis melalui WhatsApp.
- Dokter umum dan spesialis dalam satu tempat.
- Biaya layanan transparan dan dapat dibayar online.

## Fasilitas
- Ruang tunggu nyaman dan ber-AC
- Ruang periksa anak
- Area parkir
- Akses kursi roda$src$)
where slug = 'tentang' and coalesce(content_json->>'source', '') = '';

-- ---------------------------------------------------------------------------
-- FAQ (dilewati bila pertanyaan yang sama sudah ada)
-- ---------------------------------------------------------------------------
insert into public.faqs (question, answer, sort_order, is_published)
select q, a, o, true
from (values
  ('Bagaimana cara membuat janji temu?',
   'Pilih menu Booking, tentukan layanan, dokter, tanggal, dan jam yang tersedia, lalu lengkapi data dan pembayaran. Kode booking akan dikirim melalui WhatsApp.', 10),
  ('Apakah harus membayar di muka?',
   'Ya, booking online dikonfirmasi setelah pembayaran berhasil. Batas waktu pembayaran ditampilkan saat booking; jika terlewat, slot akan dilepas otomatis.', 20),
  ('Metode pembayaran apa saja yang tersedia?',
   'Pembayaran online melalui Midtrans: transfer virtual account bank, e-wallet, QRIS, dan kartu kredit/debit.', 30),
  ('Bisakah saya membatalkan atau mengubah jadwal?',
   'Bisa, dari halaman Booking Saya, selama masih dalam batas waktu yang ditentukan klinik sebelum jadwal. Perubahan jadwal dibatasi jumlahnya per booking.', 40),
  ('Apakah biaya dikembalikan jika saya membatalkan?',
   'Pengembalian dana diproses oleh admin klinik sesuai kebijakan yang berlaku. Silakan hubungi kami untuk informasi lebih lanjut.', 50),
  ('Kapan saya harus datang?',
   'Mohon datang 15 menit sebelum jadwal untuk proses pendaftaran ulang. Tunjukkan kode booking kepada petugas.', 60),
  ('Apakah klinik menerima BPJS atau asuransi?',
   'Saat ini booking online hanya untuk pasien umum. Untuk informasi asuransi, silakan hubungi kami melalui halaman Kontak.', 70),
  ('Apakah bisa datang langsung tanpa booking?',
   'Bisa, namun pasien dengan booking online akan didahulukan sesuai jadwalnya. Kami sarankan booking terlebih dahulu.', 80)
) as f(q, a, o)
where not exists (select 1 from public.faqs x where x.question = f.q);

-- ---------------------------------------------------------------------------
-- Kontak / profil klinik (FIKTIF — hanya mengisi field yang masih kosong)
-- ---------------------------------------------------------------------------
update public.site_settings
set value_json = jsonb_build_object(
      'name',     coalesce(nullif(value_json->>'name', ''), 'SehatKlinik'),
      'address',  coalesce(nullif(value_json->>'address', ''), 'Jl. Contoh Sehat No. 10, Kecamatan Contoh, Jakarta Selatan 12345'),
      'phone',    coalesce(nullif(value_json->>'phone', ''), '0800-0000-0000'),
      'whatsapp', coalesce(nullif(value_json->>'whatsapp', ''), '0800-0000-0001'),
      'email',    coalesce(nullif(value_json->>'email', ''), 'halo@sehatklinik.example'),
      'hours',    coalesce(nullif(value_json->>'hours', ''), 'Senin–Jumat 08.00–20.00 WIB, Sabtu 08.00–13.00 WIB, Minggu & libur nasional tutup')
    ),
    updated_at = now()
where key = 'clinic.profile';
