-- Parameter opsional (dokter / rentang jam) diberi default NULL agar dapat dihilangkan pemanggil.
drop function if exists public.count_active_bookings_on(uuid, date, time, time);

create or replace function public.count_active_bookings_on(
  p_date date,
  p_doctor_id uuid default null,  -- null = seluruh dokter (pengecualian tingkat klinik)
  p_start time default null,      -- null = sepanjang hari
  p_end time default null
)
returns integer language sql stable security invoker set search_path = '' as $$
  select count(*)::integer
  from public.bookings b
  where b.status in ('PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS')
    and (p_doctor_id is null or b.doctor_id = p_doctor_id)
    and (b.appointment_start at time zone 'Asia/Jakarta')::date = p_date
    and (
      p_start is null or p_end is null
      or tsrange(
           (b.appointment_start at time zone 'Asia/Jakarta'),
           (b.appointment_end at time zone 'Asia/Jakarta'), '[)')
         && tsrange(p_date + p_start, p_date + p_end, '[)')
    )
$$;
revoke execute on function public.count_active_bookings_on(date, uuid, time, time) from public, anon;
grant execute on function public.count_active_bookings_on(date, uuid, time, time) to authenticated, service_role;
