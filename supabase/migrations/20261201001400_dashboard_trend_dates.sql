-- Perbaikan: tren dashboard mengembalikan tanggal 'YYYY-MM-DD' (sebelumnya timestamp dari
-- generate_series, yang membuat halaman dashboard gagal memformat tanggal).
create or replace function public.dashboard_summary()
returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_tz constant text := 'Asia/Jakarta';
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_month_start timestamptz := (date_trunc('month', v_today::timestamp)) at time zone 'Asia/Jakarta';
  v_result jsonb;
begin
  if not private.is_staff() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;

  select jsonb_build_object(
    'today', v_today,
    'today_appointments', (
      select count(*) from public.bookings b
      where (b.appointment_start at time zone v_tz)::date = v_today
        and b.status in ('PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS', 'COMPLETED')),
    'today_waiting_checkin', (
      select count(*) from public.bookings b
      where (b.appointment_start at time zone v_tz)::date = v_today and b.status = 'CONFIRMED'),
    'bookings_this_month', (select count(*) from public.bookings b where b.created_at >= v_month_start),
    'pending_payments', (
      select count(*) from public.bookings b
      where b.status = 'PENDING_PAYMENT' and (b.expires_at is null or b.expires_at > now())),
    'collected_this_month', (
      select coalesce(sum(p.amount - p.refunded_amount), 0) from public.payments p
      where p.status in ('PAID', 'PARTIALLY_REFUNDED', 'REFUNDED') and p.paid_at >= v_month_start),
    'recognized_this_month', (
      select coalesce(sum(b.price_snapshot), 0) from public.bookings b
      where b.status = 'COMPLETED' and b.appointment_start >= v_month_start),
    'payments_need_attention', (select count(*) from public.payments p where p.needs_attention),
    'failed_notifications_7d', (
      select count(*) from public.notification_logs n
      where n.status = 'PERMANENT_FAILURE' and n.created_at >= now() - interval '7 days'),
    'trend', (
      select coalesce(jsonb_agg(jsonb_build_object('date', to_char(d.day, 'YYYY-MM-DD'), 'count', coalesce(c.n, 0)) order by d.day), '[]'::jsonb)
      from generate_series(v_today - 13, v_today, interval '1 day') as d(day)
      left join (
        select (b.created_at at time zone v_tz)::date as day, count(*) as n
        from public.bookings b
        where b.created_at >= ((v_today - 13)::timestamp at time zone v_tz)
        group by 1
      ) c on c.day = d.day::date
    )
  ) into v_result;
  return v_result;
end;
$$;

