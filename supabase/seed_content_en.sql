-- Terjemahan English awal untuk konten website (lihat migration 20261202000100_content_i18n).
-- Aman dijalankan berulang: hanya mengisi kolom/field English yang MASIH KOSONG.
-- Teks Bahasa Indonesia tidak diubah. Admin dapat menyunting hasilnya di Panel Admin.

-- ---------------------------------------------------------------------------
-- Layanan
-- ---------------------------------------------------------------------------
update public.services s
set name_en = coalesce(s.name_en, t.name_en),
    description_en = coalesce(s.description_en, t.description_en)
from (values
  ('konsultasi-dokter-umum', 'General Practitioner Consultation',
   'Examination and consultation for common health complaints such as fever, cough, colds, headaches, and digestive problems. Includes a basic physical examination and a prescription if needed.'),
  ('konsultasi-dokter-anak', 'Pediatric Consultation',
   'Growth and development checks, children''s health complaints, plus nutrition and immunization consultations for infants through adolescents.'),
  ('konsultasi-penyakit-dalam', 'Internal Medicine Consultation',
   'Consultation with an internal medicine specialist for hypertension, diabetes, cholesterol, stomach disorders, and other chronic conditions.'),
  ('medical-check-up-dasar', 'Basic Medical Check-Up',
   'Routine health check package: medical history, physical examination, blood pressure, body mass index, and a results consultation. Laboratory tests are charged separately.'),
  ('vaksinasi-dewasa', 'Adult Vaccination',
   'Consultation and vaccination for adults (e.g. influenza, hepatitis B). The price does not include the vaccine; vaccine availability is confirmed during the visit.'),
  ('perawatan-luka', 'Wound Care',
   'Wound cleaning, minor suturing, and dressing changes by a general practitioner.')
) as t(slug, name_en, description_en)
where s.slug = t.slug and (s.name_en is null or s.description_en is null);

-- ---------------------------------------------------------------------------
-- Dokter (berdasarkan spesialisasi & bio bawaan seed_content.sql)
-- ---------------------------------------------------------------------------
update public.doctors set specialty_en = 'General Practitioner' where specialty = 'Dokter Umum' and specialty_en is null;
update public.doctors set specialty_en = 'Pediatrician' where specialty = 'Spesialis Anak' and specialty_en is null;
update public.doctors set specialty_en = 'Internal Medicine Specialist' where specialty = 'Spesialis Penyakit Dalam' and specialty_en is null;

update public.doctors d
set bio_en = t.bio_en
from (values
  ('Berpengalaman lebih dari 8 tahun menangani keluhan kesehatan umum dan keluarga. Mengutamakan penjelasan yang jelas agar pasien memahami kondisi dan pengobatannya.',
   'Over 8 years of experience treating general and family health complaints. Puts clear explanations first so patients understand their condition and treatment.'),
  ('Dokter spesialis anak dengan perhatian khusus pada tumbuh kembang, gizi, dan imunisasi. Ramah anak dan terbiasa mendampingi orang tua baru.',
   'A pediatrician with a special focus on growth and development, nutrition, and immunization. Child-friendly and experienced in supporting new parents.'),
  ('Spesialis penyakit dalam yang berfokus pada pengelolaan hipertensi, diabetes, dan penyakit kronis, dengan pendekatan pemantauan jangka panjang.',
   'An internal medicine specialist focused on managing hypertension, diabetes, and chronic diseases through long-term monitoring.'),
  ('Menangani konsultasi umum, perawatan luka, dan pemeriksaan kesehatan berkala. Aktif dalam edukasi gaya hidup sehat dan pencegahan penyakit.',
   'Handles general consultations, wound care, and routine health checks. Active in healthy lifestyle education and disease prevention.')
) as t(bio, bio_en)
where d.bio = t.bio and d.bio_en is null;

-- ---------------------------------------------------------------------------
-- FAQ
-- ---------------------------------------------------------------------------
update public.faqs f
set question_en = t.question_en, answer_en = t.answer_en
from (values
  ('Bagaimana cara membuat janji temu?', 'How do I make an appointment?',
   'Open the Booking menu, choose a service, doctor, date, and an available time, then complete your details and payment. Your booking code will be sent via WhatsApp.'),
  ('Apakah harus membayar di muka?', 'Do I have to pay in advance?',
   'Yes, online bookings are confirmed once the payment succeeds. The payment deadline is shown when you book; if it passes, the slot is released automatically.'),
  ('Metode pembayaran apa saja yang tersedia?', 'Which payment methods are available?',
   'Online payment via Midtrans: bank virtual account transfer, e-wallets, QRIS, and credit/debit cards.'),
  ('Bisakah saya membatalkan atau mengubah jadwal?', 'Can I cancel or reschedule?',
   'Yes, from the My Bookings page, as long as it is within the time limit set by the clinic before the appointment. The number of reschedules per booking is limited.'),
  ('Apakah biaya dikembalikan jika saya membatalkan?', 'Will I get a refund if I cancel?',
   'Refunds are processed by the clinic admin according to the applicable policy. Please contact us for more information.'),
  ('Kapan saya harus datang?', 'When should I arrive?',
   'Please arrive 15 minutes before your appointment to re-register. Show your booking code to the staff.'),
  ('Apakah klinik menerima BPJS atau asuransi?', 'Does the clinic accept BPJS or insurance?',
   'Online booking is currently for general (self-paying) patients only. For insurance information, please contact us via the Contact page.'),
  ('Apakah bisa datang langsung tanpa booking?', 'Can I walk in without a booking?',
   'Yes, but patients with online bookings are served first according to their schedule. We recommend booking in advance.')
) as t(question, question_en, answer_en)
where f.question = t.question and f.question_en is null and f.answer_en is null;

-- ---------------------------------------------------------------------------
-- Halaman Tentang
-- ---------------------------------------------------------------------------
update public.site_pages
set title_en = 'About Our Clinic',
    meta_title_en = 'About SehatinYuk',
    meta_description_en = 'A primary clinic with general practitioners and specialists, online appointment booking, and friendly service.',
    content_json_en = jsonb_build_object('version', 1, 'source', $src$SehatinYuk is a primary clinic offering general, pediatric, and internal medicine check-ups. We want seeing a doctor to feel easier: choose your doctor and schedule online, arrive on time, and skip the long queue.

## Vision
To be the family clinic of choice that is easy to access, trusted, and puts patient comfort first.

## Mission
- Provide safe medical care that meets professional standards.
- Explain conditions and treatments in language that is easy to understand.
- Use technology to reduce waiting times.
- Protect the confidentiality of patient data and medical records.

## Why choose us
- 24-hour online booking with instant confirmation.
- Automatic appointment reminders via WhatsApp.
- General practitioners and specialists in one place.
- Transparent fees that can be paid online.

## Facilities
- Comfortable, air-conditioned waiting room
- Pediatric examination room
- Parking area
- Wheelchair access$src$)
where slug = 'tentang' and content_json_en is null;

-- ---------------------------------------------------------------------------
-- Setting JSON (field ...En hanya diisi bila belum ada)
-- ---------------------------------------------------------------------------
update public.site_settings
set value_json = jsonb_build_object(
  'titleEn', 'Your Health',
  'titleHighlightEn', 'Our Priority',
  'subtitleEn', 'Professional medical care from experienced doctors. Book your appointment online, no queues.',
  'imageAltEn', 'A female doctor in a white coat with a stethoscope in a clinic examination room'
) || value_json
where key = 'home.hero' and coalesce(value_json->>'titleEn', '') = '';

update public.site_settings
set value_json = jsonb_build_object('items', (
  select jsonb_agg(
    jsonb_build_object(
      'titleEn', case item->>'title'
        when 'Dokter Profesional' then 'Professional Doctors'
        when 'Pelayanan Cepat' then 'Fast Service'
        when 'Fasilitas Modern' then 'Modern Facilities'
        when 'Penuh Kepedulian' then 'Caring Approach'
        else '' end,
      'textEn', case item->>'title'
        when 'Dokter Profesional' then 'Experienced general practitioners and specialists.'
        when 'Pelayanan Cepat' then 'Book online and arrive on schedule, without long queues.'
        when 'Fasilitas Modern' then 'Comfortable examination rooms and well-maintained equipment.'
        when 'Penuh Kepedulian' then 'We explain your condition in language that is easy to understand.'
        else '' end
    ) || item
    order by ord)
  from jsonb_array_elements(value_json->'items') with ordinality as e(item, ord)
))
where key = 'home.highlights'
  and jsonb_array_length(value_json->'items') > 0
  and coalesce(value_json->'items'->0->>'titleEn', '') = '';

update public.site_settings
set value_json = jsonb_build_object(
  'hoursEn', 'Mon–Fri 08:00–20:00 WIB, Sat 08:00–13:00 WIB, closed on Sundays & public holidays'
) || value_json
where key = 'clinic.profile' and coalesce(value_json->>'hoursEn', '') = '';

update public.site_settings
set value_json = jsonb_build_object(
  'titleEn', 'SehatinYuk',
  'descriptionEn', 'Book clinic appointments online.'
) || value_json
where key = 'seo.default' and coalesce(value_json->>'titleEn', '') = '';
