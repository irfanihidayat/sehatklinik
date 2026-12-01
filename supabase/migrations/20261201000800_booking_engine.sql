-- SehatKlinik — booking engine (Fase 5)
-- Acuan: docs/BOOKING_PAYMENT_RULES.md, docs/TRD.md §6
--
-- Desain:
--   * private.compute_slots() adalah SATU-SATUNYA sumber kebenaran slot. Dipakai oleh
--     get_available_slots (tampilan) dan create/reschedule (validasi), sehingga keduanya tidak bisa berbeda.
--   * create_booking: per dokter diserialkan dengan pg_advisory_xact_lock, slot divalidasi ulang di
--     dalam transaksi, harga diambil dari DB (snapshot). Exclusion constraint bookings_no_doctor_overlap
--     tetap menjadi penjaga terakhir.
--   * Booking PENDING_PAYMENT yang lewat expires_at dianggap tidak memegang slot dan
--     ditandai EXPIRED secara "lazy" saat booking baru dibuat (cron Fase 9 melakukan hal yang sama berkala).
--   * Perubahan status hanya lewat fungsi di file ini (tidak ada policy UPDATE untuk client).
--
-- Kode error (dipetakan ke pesan oleh aplikasi): AUTH_REQUIRED, FORBIDDEN, PATIENT_PROFILE_REQUIRED,
-- PATIENT_NOT_FOUND, SLOT_UNAVAILABLE, PATIENT_OVERLAP, TOO_MANY_PENDING, PAYMENT_OPTION_INVALID,
-- NOTES_TOO_LONG, BOOKING_NOT_FOUND, INVALID_STATUS, CANCEL_NOT_ALLOWED, CANCEL_WINDOW_PASSED,
-- RESCHEDULE_NOT_ALLOWED, RESCHEDULE_LIMIT, TRANSITION_NOT_ALLOWED, REASON_REQUIRED, TOO_EARLY.

-- ---------------------------------------------------------------------------
-- Aturan tambahan pembayaran
-- ---------------------------------------------------------------------------
insert into public.clinic_rules (key, value_json, description) values
  ('deposit_type', '"PERCENTAGE"', 'Jenis DP untuk mode FULL_OR_DEPOSIT: PERCENTAGE atau FIXED'),
  ('deposit_value', '50', 'Nilai DP: persen (PERCENTAGE) atau Rupiah (FIXED)')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Pembaca aturan (dengan default aman bila nilai rusak/hilang)
-- ---------------------------------------------------------------------------
create or replace function private.rule_int(p_key text, p_default integer)
returns integer language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  select value_json into v from public.clinic_rules where key = p_key;
  if v is null or jsonb_typeof(v) <> 'number' then return p_default; end if;
  return (v #>> '{}')::numeric::integer;
end;
$$;

create or replace function private.rule_bool(p_key text, p_default boolean)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  select value_json into v from public.clinic_rules where key = p_key;
  if v is null or jsonb_typeof(v) <> 'boolean' then return p_default; end if;
  return (v #>> '{}')::boolean;
end;
$$;

create or replace function private.rule_text(p_key text, p_default text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  select value_json into v from public.clinic_rules where key = p_key;
  if v is null or jsonb_typeof(v) <> 'string' then return p_default; end if;
  return v #>> '{}';
end;
$$;

-- ---------------------------------------------------------------------------
-- Riwayat status: alasan diambil dari setting transaksi `app.status_reason`
-- ---------------------------------------------------------------------------
create or replace function public.log_booking_status_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.booking_status_history (booking_id, from_status, to_status, actor_profile_id, reason)
    values (
      new.id,
      case when tg_op = 'UPDATE' then old.status end,
      new.status,
      auth.uid(),
      nullif(current_setting('app.status_reason', true), '')
    );
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Slot
-- ---------------------------------------------------------------------------
create or replace function private.compute_slots(
  p_doctor_id uuid,
  p_service_id uuid,
  p_date date,
  p_ignore_booking uuid default null
)
returns table (slot_start timestamptz, slot_end timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_tz constant text := 'Asia/Jakarta';
  v_now timestamptz := now();
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
  v_duration integer;
  v_min_adv integer := private.rule_int('min_advance_minutes', 120);
  v_max_days integer := private.rule_int('max_advance_days', 30);
  v_default_step integer := private.rule_int('default_slot_interval_minutes', 30);
  v_dow integer := extract(dow from p_date)::integer;
begin
  if not private.rule_bool('booking_enabled', true) then return; end if;
  if p_date is null or p_date < v_today or p_date > v_today + v_max_days then return; end if;

  -- Dokter & layanan aktif, dan dokter menangani layanan tersebut.
  select s.duration_minutes into v_duration
  from public.services s
  join public.doctor_services ds on ds.service_id = s.id and ds.doctor_id = p_doctor_id
  join public.doctors d on d.id = p_doctor_id and d.is_active
  where s.id = p_service_id and s.is_active;
  if v_duration is null then return; end if;

  -- Libur sepanjang hari (dokter atau klinik).
  if exists (
    select 1 from public.schedule_exceptions e
    where e.exception_date = p_date and (e.doctor_id = p_doctor_id or e.doctor_id is null)
      and e.is_closed and e.start_time is null
  ) then return; end if;

  return query
  with special as (
    select e.start_time as ws, e.end_time as we,
           coalesce((select min(x.slot_interval_minutes) from public.doctor_schedules x
                     where x.doctor_id = p_doctor_id and x.is_active and x.day_of_week = v_dow), v_default_step) as step
    from public.schedule_exceptions e
    where e.exception_date = p_date and (e.doctor_id = p_doctor_id or e.doctor_id is null) and not e.is_closed
  ),
  windows as (
    select ws, we, step from special
    union all
    select s.start_time, s.end_time, s.slot_interval_minutes
    from public.doctor_schedules s
    where s.doctor_id = p_doctor_id and s.is_active and s.day_of_week = v_dow
      and (s.effective_from is null or s.effective_from <= p_date)
      and (s.effective_until is null or s.effective_until >= p_date)
      and not exists (select 1 from special)  -- jam praktik khusus menggantikan jadwal mingguan
  ),
  candidates as (
    select ((p_date + w.ws) + make_interval(mins => g * w.step)) at time zone v_tz as cs
    from windows w
    cross join lateral generate_series(
      0,
      floor((public.time_to_minutes(w.we) - public.time_to_minutes(w.ws) - v_duration)::numeric / w.step)::integer
    ) as g
  )
  select distinct c.cs, c.cs + make_interval(mins => v_duration)
  from candidates c
  where c.cs >= v_now + make_interval(mins => v_min_adv)
    and not exists (
      select 1 from public.schedule_exceptions e
      where e.exception_date = p_date and (e.doctor_id = p_doctor_id or e.doctor_id is null)
        and e.is_closed and e.start_time is not null
        and tstzrange(c.cs, c.cs + make_interval(mins => v_duration), '[)')
            && tstzrange((p_date + e.start_time) at time zone v_tz, (p_date + e.end_time) at time zone v_tz, '[)')
    )
    and not exists (
      select 1 from public.bookings b
      where b.doctor_id = p_doctor_id
        and b.id is distinct from p_ignore_booking
        and b.status in ('PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS')
        and not (b.status = 'PENDING_PAYMENT' and b.expires_at is not null and b.expires_at <= v_now)
        and tstzrange(b.appointment_start, b.appointment_end, '[)')
            && tstzrange(c.cs, c.cs + make_interval(mins => v_duration), '[)')
    )
  order by 1;
end;
$$;

-- API publik: hanya mengembalikan jam tersedia (tidak membocorkan siapa yang membooking).
create or replace function public.get_available_slots(p_doctor_id uuid, p_service_id uuid, p_date date)
returns table (slot_start timestamptz, slot_end timestamptz)
language sql stable security definer set search_path = '' as $$
  select * from private.compute_slots(p_doctor_id, p_service_id, p_date)
$$;

-- ---------------------------------------------------------------------------
-- Expire booking PENDING_PAYMENT yang lewat batas (idempotent)
-- ---------------------------------------------------------------------------
create or replace function private.expire_overdue(p_doctor_id uuid default null)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare v_count integer;
begin
  perform set_config('app.status_reason', 'Batas waktu pembayaran terlewati', true);
  with expired as (
    update public.bookings
    set status = 'EXPIRED'
    where status = 'PENDING_PAYMENT'
      and expires_at is not null and expires_at <= now()
      and (p_doctor_id is null or doctor_id = p_doctor_id)
    returning id
  ), pay as (
    update public.payments set status = 'EXPIRED'
    where booking_id in (select id from expired) and status in ('UNPAID', 'PENDING')
    returning 1
  )
  select count(*) into v_count from expired;
  perform set_config('app.status_reason', '', true);
  return v_count;
end;
$$;

-- Untuk cron (Fase 9): hanya service_role.
create or replace function public.expire_overdue_bookings()
returns integer language sql volatile security definer set search_path = '' as $$
  select private.expire_overdue(null)
$$;

-- ---------------------------------------------------------------------------
-- Pembuatan booking (atomik)
-- ---------------------------------------------------------------------------
create or replace function public.create_booking(
  p_service_id uuid,
  p_doctor_id uuid,
  p_start timestamptz,
  p_payment_option text default null,  -- FULL | DEPOSIT | ONSITE (divalidasi terhadap payment_mode)
  p_notes text default null,
  p_patient_id uuid default null         -- wajib untuk staf; untuk pasien selalu dirinya sendiri
)
returns table (booking_id uuid, booking_code text)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role public.app_role := private.current_app_role();
  v_patient uuid;
  v_price numeric(12, 2);
  v_duration integer;
  v_end timestamptz;
  v_mode text := private.rule_text('payment_mode', 'FULL');
  v_allow_onsite boolean := private.rule_bool('allow_pay_at_clinic', false);
  v_allowed text[];
  v_option text;
  v_deposit_type text;
  v_deposit_value integer := greatest(private.rule_int('deposit_value', 50), 0);
  v_amount numeric(12, 2);
  v_status public.booking_status;
  v_expires timestamptz;
  v_code text;
  v_id uuid;
  v_attempt integer := 0;
begin
  -- 1. Siapa membooking untuk siapa
  if v_role is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if v_role = 'PATIENT' then
    v_patient := private.current_patient_id();
    if v_patient is null then raise exception 'PATIENT_PROFILE_REQUIRED'; end if;
    if p_patient_id is not null and p_patient_id <> v_patient then
      raise exception 'FORBIDDEN' using errcode = '42501';
    end if;
  elsif v_role in ('ADMIN', 'RECEPTIONIST') then
    v_patient := p_patient_id;
    if v_patient is null or not exists (select 1 from public.patients where id = v_patient) then
      raise exception 'PATIENT_NOT_FOUND';
    end if;
  else
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if p_notes is not null and char_length(p_notes) > 500 then raise exception 'NOTES_TOO_LONG'; end if;
  if p_start is null or p_service_id is null or p_doctor_id is null then raise exception 'SLOT_UNAVAILABLE'; end if;

  -- 2. Serialisasi per dokter (request bersamaan menunggu di sini)
  perform pg_advisory_xact_lock(hashtextextended('booking:' || p_doctor_id::text, 0));

  -- 3. Lepaskan slot dari booking pending yang kedaluwarsa
  perform private.expire_overdue(p_doctor_id);

  -- 4. Validasi ulang slot dengan sumber kebenaran yang sama dengan tampilan
  if not exists (
    select 1 from private.compute_slots(p_doctor_id, p_service_id, (p_start at time zone 'Asia/Jakarta')::date) s
    where s.slot_start = p_start
  ) then
    raise exception 'SLOT_UNAVAILABLE';
  end if;

  -- 5. Harga & durasi dari database (bukan dari browser)
  select s.price, s.duration_minutes into v_price, v_duration from public.services s where s.id = p_service_id;
  v_end := p_start + make_interval(mins => v_duration);

  -- 6. Batas pasien
  if exists (
    select 1 from public.bookings b
    where b.patient_id = v_patient
      and b.status in ('PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS')
      and tstzrange(b.appointment_start, b.appointment_end, '[)') && tstzrange(p_start, v_end, '[)')
  ) then
    raise exception 'PATIENT_OVERLAP';
  end if;
  if v_role = 'PATIENT' and (
    select count(*) from public.bookings b
    where b.patient_id = v_patient and b.status = 'PENDING_PAYMENT'
  ) >= 3 then
    raise exception 'TOO_MANY_PENDING';
  end if;

  -- 7. Opsi & nominal pembayaran (dihitung server)
  v_allowed := case v_mode
    when 'FULL' then array['FULL']
    when 'DEPOSIT_FIXED' then array['DEPOSIT']
    when 'DEPOSIT_PERCENTAGE' then array['DEPOSIT']
    when 'ONSITE' then array['ONSITE']
    when 'FULL_OR_DEPOSIT' then array['FULL', 'DEPOSIT']
    else array['FULL']
  end;
  if v_allow_onsite and not ('ONSITE' = any (v_allowed)) then v_allowed := v_allowed || 'ONSITE'; end if;

  v_option := upper(coalesce(nullif(p_payment_option, ''), v_allowed[1]));
  if v_price = 0 then v_option := 'ONSITE'; -- layanan gratis: tidak perlu pembayaran online
  elsif not (v_option = any (v_allowed)) then raise exception 'PAYMENT_OPTION_INVALID';
  end if;

  if v_option = 'DEPOSIT' then
    v_deposit_type := case v_mode
      when 'DEPOSIT_FIXED' then 'FIXED'
      when 'DEPOSIT_PERCENTAGE' then 'PERCENTAGE'
      else private.rule_text('deposit_type', 'PERCENTAGE')
    end;
    v_amount := case v_deposit_type
      when 'FIXED' then least(v_deposit_value::numeric, v_price)
      else round(v_price * least(v_deposit_value, 100) / 100.0, 0)
    end;
    if v_amount <= 0 then v_option := 'FULL'; v_amount := v_price; end if;
  else
    v_amount := v_price;
  end if;

  if v_option = 'ONSITE' then
    v_status := 'CONFIRMED';
    v_expires := null;
  else
    v_status := 'PENDING_PAYMENT';
    v_expires := now() + make_interval(mins => greatest(private.rule_int('pending_payment_expiry_minutes', 30), 5));
  end if;

  -- 8. Insert booking (kode unik; retry bila kebetulan bentrok)
  loop
    v_attempt := v_attempt + 1;
    v_code := 'SK' || to_char(now() at time zone 'Asia/Jakarta', 'YYMMDD') || '-'
              || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    begin
      insert into public.bookings (
        booking_code, patient_id, doctor_id, service_id, appointment_start, appointment_end,
        status, price_snapshot, notes, expires_at, created_by
      ) values (
        v_code, v_patient, p_doctor_id, p_service_id, p_start, v_end,
        v_status, v_price, nullif(trim(p_notes), ''), v_expires, auth.uid()
      ) returning id into v_id;
      exit;
    exception
      when unique_violation then
        if v_attempt >= 5 then raise; end if;
      when exclusion_violation then
        raise exception 'SLOT_UNAVAILABLE';
    end;
  end loop;

  -- 9. Payment record (transaksi gateway dibuat di Fase 6)
  insert into public.payments (booking_id, gateway, gateway_order_id, amount, currency, payment_type, status)
  values (
    v_id,
    case when v_option = 'ONSITE' then 'onsite' else 'midtrans' end,
    v_code || '-1',
    v_amount,
    'IDR',
    v_option::public.payment_type,
    'UNPAID'
  );

  return query select v_id, v_code;
end;
$$;

-- ---------------------------------------------------------------------------
-- Pembatalan
-- ---------------------------------------------------------------------------
create or replace function public.cancel_booking(p_booking_id uuid, p_reason text default null)
returns table (needs_refund boolean)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role public.app_role := private.current_app_role();
  b public.bookings;
  v_paid boolean;
begin
  if v_role is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'BOOKING_NOT_FOUND'; end if;

  if v_role = 'PATIENT' then
    if b.patient_id is distinct from private.current_patient_id() then raise exception 'BOOKING_NOT_FOUND'; end if;
    if not private.rule_bool('allow_patient_cancel', true) then raise exception 'CANCEL_NOT_ALLOWED'; end if;
    if b.status not in ('PENDING_PAYMENT', 'CONFIRMED') then raise exception 'INVALID_STATUS'; end if;
    if b.status = 'CONFIRMED'
       and now() > b.appointment_start - make_interval(mins => private.rule_int('cancel_before_minutes', 720)) then
      raise exception 'CANCEL_WINDOW_PASSED';
    end if;
  elsif v_role in ('ADMIN', 'RECEPTIONIST') then
    if b.status not in ('PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN') then raise exception 'INVALID_STATUS'; end if;
  else
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if p_reason is not null and char_length(p_reason) > 500 then raise exception 'NOTES_TOO_LONG'; end if;
  perform set_config('app.status_reason', coalesce(nullif(trim(p_reason), ''), 'Dibatalkan'), true);
  update public.bookings set status = 'CANCELLED', expires_at = null where id = b.id;
  perform set_config('app.status_reason', '', true);

  update public.payments set status = 'CANCELLED'
  where booking_id = b.id and status in ('UNPAID', 'PENDING');
  select exists (select 1 from public.payments where booking_id = b.id and status = 'PAID') into v_paid;

  -- Refund TIDAK dianggap selesai di sini; diproses terpisah (Fase 6) dengan audit trail.
  return query select v_paid;
end;
$$;

-- ---------------------------------------------------------------------------
-- Penjadwalan ulang (dokter & layanan tetap)
-- ---------------------------------------------------------------------------
create or replace function public.reschedule_booking(p_booking_id uuid, p_new_start timestamptz)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role public.app_role := private.current_app_role();
  b public.bookings;
  v_duration integer;
begin
  if v_role is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into b from public.bookings where id = p_booking_id;
  if not found then raise exception 'BOOKING_NOT_FOUND'; end if;

  if v_role = 'PATIENT' then
    if b.patient_id is distinct from private.current_patient_id() then raise exception 'BOOKING_NOT_FOUND'; end if;
    if not private.rule_bool('allow_patient_reschedule', true) then raise exception 'RESCHEDULE_NOT_ALLOWED'; end if;
    if b.reschedule_count >= private.rule_int('reschedule_limit', 1) then raise exception 'RESCHEDULE_LIMIT'; end if;
    if now() > b.appointment_start - make_interval(mins => private.rule_int('cancel_before_minutes', 720)) then
      raise exception 'CANCEL_WINDOW_PASSED';
    end if;
  elsif v_role not in ('ADMIN', 'RECEPTIONIST') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('booking:' || b.doctor_id::text, 0));
  perform private.expire_overdue(b.doctor_id);

  select * into b from public.bookings where id = p_booking_id for update;
  if b.status not in ('PENDING_PAYMENT', 'CONFIRMED') then raise exception 'INVALID_STATUS'; end if;

  if p_new_start is null or not exists (
    select 1 from private.compute_slots(b.doctor_id, b.service_id, (p_new_start at time zone 'Asia/Jakarta')::date, b.id) s
    where s.slot_start = p_new_start
  ) then
    raise exception 'SLOT_UNAVAILABLE';
  end if;

  select duration_minutes into v_duration from public.services where id = b.service_id;
  begin
    update public.bookings
    set appointment_start = p_new_start,
        appointment_end = p_new_start + make_interval(mins => v_duration),
        reschedule_count = reschedule_count + 1
    where id = b.id;
  exception when exclusion_violation then
    raise exception 'SLOT_UNAVAILABLE';
  end;

  insert into public.booking_status_history (booking_id, from_status, to_status, actor_profile_id, reason)
  values (
    b.id, b.status, b.status, auth.uid(),
    'Dijadwalkan ulang dari ' || to_char(b.appointment_start at time zone 'Asia/Jakarta', 'DD-MM-YYYY HH24:MI') || ' WIB'
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Transisi status operasional
-- ---------------------------------------------------------------------------
create or replace function public.transition_booking_status(
  p_booking_id uuid,
  p_to public.booking_status,
  p_reason text default null
)
returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role public.app_role := private.current_app_role();
  v_doctor uuid := private.current_doctor_id();
  b public.bookings;
  v_staff boolean;
  v_assigned_doctor boolean;
begin
  if v_role is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into b from public.bookings where id = p_booking_id for update;
  if not found then raise exception 'BOOKING_NOT_FOUND'; end if;

  v_staff := v_role in ('ADMIN', 'RECEPTIONIST');
  v_assigned_doctor := v_role = 'DOCTOR' and v_doctor is not null and v_doctor = b.doctor_id;
  if not v_staff and not v_assigned_doctor then
    -- tidak membocorkan keberadaan booking milik orang lain
    raise exception 'BOOKING_NOT_FOUND';
  end if;

  -- Matriks transisi. Pembatalan lewat cancel_booking; CONFIRMED dari pembayaran lewat webhook (Fase 6).
  if not (
       (b.status = 'CONFIRMED'   and p_to = 'CHECKED_IN'  and v_staff)
    or (b.status = 'CHECKED_IN'  and p_to = 'IN_PROGRESS' and (v_staff or v_assigned_doctor))
    or (b.status = 'IN_PROGRESS' and p_to = 'COMPLETED'   and (v_staff or v_assigned_doctor))
    or (b.status = 'CONFIRMED'   and p_to = 'NO_SHOW'     and v_staff)
  ) then
    raise exception 'TRANSITION_NOT_ALLOWED';
  end if;

  if p_to = 'NO_SHOW' and now() < b.appointment_start then raise exception 'TOO_EARLY'; end if;
  if p_to = 'CHECKED_IN' and (b.appointment_start at time zone 'Asia/Jakarta')::date
                             <> (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'TOO_EARLY';
  end if;
  if p_reason is not null and char_length(p_reason) > 500 then raise exception 'NOTES_TOO_LONG'; end if;

  perform set_config('app.status_reason', coalesce(trim(p_reason), ''), true);
  update public.bookings set status = p_to where id = b.id;
  perform set_config('app.status_reason', '', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Hak eksekusi
-- ---------------------------------------------------------------------------
revoke execute on function private.rule_int(text, integer), private.rule_bool(text, boolean), private.rule_text(text, text),
  private.compute_slots(uuid, uuid, date, uuid), private.expire_overdue(uuid)
  from public, anon, authenticated;

revoke execute on function public.get_available_slots(uuid, uuid, date),
  public.create_booking(uuid, uuid, timestamptz, text, text, uuid),
  public.cancel_booking(uuid, text),
  public.reschedule_booking(uuid, timestamptz),
  public.transition_booking_status(uuid, public.booking_status, text),
  public.expire_overdue_bookings()
  from public, anon, authenticated;

grant execute on function public.get_available_slots(uuid, uuid, date) to anon, authenticated, service_role;
grant execute on function public.create_booking(uuid, uuid, timestamptz, text, text, uuid),
  public.cancel_booking(uuid, text),
  public.reschedule_booking(uuid, timestamptz),
  public.transition_booking_status(uuid, public.booking_status, text)
  to authenticated;
grant execute on function public.expire_overdue_bookings() to service_role;
