-- Penjadwal cron SehatKlinik via Supabase pg_cron + pg_net (untuk Vercel Hobby).
-- Jalankan SEKALI di Supabase Dashboard → SQL Editor (bukan migration: berisi URL deployment & secret).
--
-- 1) Aktifkan ekstensi: Dashboard → Database → Extensions → aktifkan "pg_cron" dan "pg_net"
--    (atau jalankan dua baris berikut).
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 2) Simpan CRON_SECRET di Vault (ganti <CRON_SECRET> dengan nilai yang SAMA dengan env di Vercel).
--    Jangan commit nilai ini ke repository.
select vault.create_secret('<CRON_SECRET>', 'sehatklinik_cron_secret');

-- 3) Jadwalkan kedua job tiap 5 menit.
select cron.schedule(
  'sehatklinik-booking-expiration',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://sehatklinik-theta.vercel.app/api/cron/booking-expiration',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'sehatklinik_cron_secret'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);

select cron.schedule(
  'sehatklinik-appointment-reminders',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://sehatklinik-theta.vercel.app/api/cron/appointment-reminders',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'sehatklinik_cron_secret'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);

-- Cek:   select jobname, schedule, active from cron.job;
-- Hasil: select status_code, created from net._http_response order by created desc limit 10;
--        dan Admin → Pengaturan → "Job terjadwal" harus menunjukkan "Normal" dalam ±5 menit.
-- Hapus: select cron.unschedule('sehatklinik-booking-expiration');
--        select cron.unschedule('sehatklinik-appointment-reminders');
