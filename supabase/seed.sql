-- SehatKlinik — seed DEVELOPMENT/DEMO. Idempotent (aman dijalankan ulang).
-- Data bertanda [DEMO] bukan data klinik nyata; hapus/ganti sebelum go-live.

-- Aturan default (docs/BOOKING_PAYMENT_RULES.md §1)
insert into public.clinic_rules (key, value_json, description) values
  ('booking_enabled', 'true', 'Online booking aktif'),
  ('min_advance_minutes', '120', 'Minimal jarak waktu booking dari sekarang (menit)'),
  ('max_advance_days', '30', 'Maksimal hari ke depan yang dapat dibooking'),
  ('default_slot_interval_minutes', '30', 'Interval slot default (menit)'),
  ('max_patients_per_slot', '1', 'Kapasitas slot. Hanya 1 yang didukung (exclusion constraint)'),
  ('pending_payment_expiry_minutes', '30', 'Batas waktu pembayaran (menit)'),
  ('allow_patient_cancel', 'true', 'Pasien boleh membatalkan booking'),
  ('cancel_before_minutes', '720', 'Batas pembatalan sebelum appointment (menit)'),
  ('allow_patient_reschedule', 'true', 'Pasien boleh menjadwalkan ulang'),
  ('reschedule_limit', '1', 'Maksimum reschedule per booking'),
  ('payment_mode', '"FULL_OR_DEPOSIT"', 'Mode pembayaran'),
  ('allow_pay_at_clinic', 'false', 'Izinkan bayar di klinik')
on conflict (key) do nothing;

insert into public.site_settings (key, value_json, is_public) values
  ('clinic.name', '"SehatKlinik"', true),
  ('clinic.address', '"[DEMO] Alamat klinik belum diisi"', true),
  ('clinic.phone', '""', true),
  ('clinic.timezone', '"Asia/Jakarta"', true)
on conflict (key) do nothing;

-- Template notifikasi (docs/WHATSAPP_CMS_RULES.md §2–3)
insert into public.notification_templates (key, name, body) values
  ('booking_created', 'Booking dibuat',
   'Halo {{patient_name}}, booking {{booking_code}} untuk {{service_name}} bersama {{doctor_name}} pada {{booking_date}} {{booking_time}} WIB telah dibuat. — {{clinic_name}}'),
  ('payment_instruction', 'Instruksi pembayaran',
   'Halo {{patient_name}}, silakan selesaikan pembayaran {{payment_amount}} untuk booking {{booking_code}}. — {{clinic_name}}'),
  ('payment_success', 'Pembayaran berhasil',
   'Pembayaran {{payment_amount}} untuk booking {{booking_code}} telah kami terima. Terima kasih. — {{clinic_name}}'),
  ('booking_confirmed', 'Booking dikonfirmasi',
   'Booking {{booking_code}} dikonfirmasi: {{booking_date}} {{booking_time}} WIB bersama {{doctor_name}}. — {{clinic_name}}'),
  ('appointment_reminder_1d', 'Pengingat H-1',
   'Pengingat: besok {{booking_date}} {{booking_time}} WIB Anda memiliki janji dengan {{doctor_name}} di {{clinic_name}}, {{clinic_address}}.'),
  ('appointment_reminder_same_day', 'Pengingat hari H',
   'Pengingat: hari ini pukul {{booking_time}} WIB Anda memiliki janji dengan {{doctor_name}} di {{clinic_name}}.'),
  ('booking_cancelled', 'Booking dibatalkan',
   'Booking {{booking_code}} pada {{booking_date}} {{booking_time}} WIB telah dibatalkan. — {{clinic_name}}'),
  ('booking_rescheduled', 'Booking dijadwalkan ulang',
   'Booking {{booking_code}} dijadwalkan ulang ke {{booking_date}} {{booking_time}} WIB bersama {{doctor_name}}. — {{clinic_name}}')
on conflict (key) do nothing;

insert into public.notification_rules (event_key, is_enabled, offset_minutes, template_id)
select t.key, true,
  case t.key when 'appointment_reminder_1d' then -1440 when 'appointment_reminder_same_day' then -120 end,
  t.id
from public.notification_templates t
on conflict (event_key) do nothing;

-- Katalog [DEMO]
insert into public.services (name, slug, description, duration_minutes, price, sort_order) values
  ('[DEMO] Konsultasi Umum', 'demo-konsultasi-umum', 'Layanan contoh untuk pengembangan.', 30, 150000, 1),
  ('[DEMO] Konsultasi Lanjutan', 'demo-konsultasi-lanjutan', 'Layanan contoh berdurasi 60 menit.', 60, 250000, 2)
on conflict (slug) do nothing;

insert into public.doctors (id, full_name, specialty, bio) values
  ('00000000-0000-4000-8000-00000000d001', '[DEMO] Dokter Satu', 'Dokter Umum', 'Profil contoh untuk pengembangan.'),
  ('00000000-0000-4000-8000-00000000d002', '[DEMO] Dokter Dua', 'Dokter Umum', 'Profil contoh untuk pengembangan.')
on conflict (id) do nothing;

insert into public.doctor_services (doctor_id, service_id)
select d.id, s.id from public.doctors d cross join public.services s
where d.id in ('00000000-0000-4000-8000-00000000d001', '00000000-0000-4000-8000-00000000d002')
  and s.slug like 'demo-%'
on conflict do nothing;

-- Senin–Jumat 08:00–12:00 WIB (day_of_week 1..5)
insert into public.doctor_schedules (doctor_id, day_of_week, start_time, end_time, slot_interval_minutes)
select d.id, dow, '08:00', '12:00', 30
from public.doctors d cross join generate_series(1, 5) dow
where d.id in ('00000000-0000-4000-8000-00000000d001', '00000000-0000-4000-8000-00000000d002')
  and not exists (select 1 from public.doctor_schedules x where x.doctor_id = d.id and x.day_of_week = dow);
