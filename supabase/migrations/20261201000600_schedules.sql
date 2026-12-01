-- SehatKlinik — jadwal dokter & pengecualian (Fase 4)
-- Acuan: docs/DATABASE_ERD.md (doctor_schedules, schedule_exceptions), docs/BOOKING_PAYMENT_RULES.md §2
--
-- Semantik schedule_exceptions (dipakai availability service Fase 5):
--   is_closed = true,  tanpa jam      → tutup sepanjang hari
--   is_closed = true,  dengan jam     → tutup pada rentang jam tersebut saja
--   is_closed = false, dengan jam     → jam praktik khusus; MENGGANTIKAN jadwal mingguan hari itu
--   doctor_id = null                  → berlaku untuk seluruh klinik (mis. libur nasional)

-- Jam praktik khusus wajib memiliki rentang jam.
alter table public.schedule_exceptions
  add constraint schedule_exceptions_open_needs_hours check (is_closed or start_time is not null);

-- Satu entri per dokter/tanggal/rentang yang sama (mencegah duplikat tidak sengaja).
create unique index schedule_exceptions_unique_idx on public.schedule_exceptions (
  coalesce(doctor_id, '00000000-0000-0000-0000-000000000000'::uuid),
  exception_date,
  coalesce(start_time, '00:00'),
  coalesce(end_time, '00:00')
);

-- Menit sejak tengah malam (immutable; dipakai di exclusion constraint).
create or replace function public.time_to_minutes(t time)
returns integer language sql immutable parallel safe set search_path = '' as $$
  select (extract(hour from t) * 60 + extract(minute from t))::integer
$$;

-- Jadwal mingguan aktif seorang dokter tidak boleh tumpang tindih pada hari yang sama
-- dalam periode berlaku yang beririsan.
alter table public.doctor_schedules add constraint doctor_schedules_no_overlap exclude using gist (
  doctor_id with =,
  day_of_week with =,
  int4range(public.time_to_minutes(start_time), public.time_to_minutes(end_time), '[)') with &&,
  daterange(coalesce(effective_from, '-infinity'::date), coalesce(effective_until, 'infinity'::date), '[]') with &&
) where (is_active);

-- Rentang jadwal minimal satu interval slot.
alter table public.doctor_schedules add constraint doctor_schedules_fits_interval
  check (public.time_to_minutes(end_time) - public.time_to_minutes(start_time) >= slot_interval_minutes);

revoke execute on function public.time_to_minutes(time) from public, anon, authenticated;
grant execute on function public.time_to_minutes(time) to anon, authenticated, service_role;

-- Jumlah booking aktif yang terdampak pengecualian (untuk peringatan konflik di admin).
-- security invoker: tunduk pada RLS pemanggil (staf dapat membaca semua booking).
create or replace function public.count_active_bookings_on(p_doctor_id uuid, p_date date, p_start time, p_end time)
returns integer language sql stable security invoker set search_path = '' as $$
  select count(*)::integer
  from public.bookings b
  where b.status in ('PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS')
    and (p_doctor_id is null or b.doctor_id = p_doctor_id)
    and (b.appointment_start at time zone 'Asia/Jakarta')::date = p_date
    and (
      p_start is null
      or tsrange(
           (b.appointment_start at time zone 'Asia/Jakarta'),
           (b.appointment_end at time zone 'Asia/Jakarta'), '[)')
         && tsrange(p_date + p_start, p_date + p_end, '[)')
    )
$$;
revoke execute on function public.count_active_bookings_on(uuid, date, time, time) from public, anon;
grant execute on function public.count_active_bookings_on(uuid, date, time, time) to authenticated, service_role;
