-- SehatKlinik — outbox notifikasi WhatsApp (Fase 7)
-- Acuan: docs/WHATSAPP_CMS_RULES.md §2–5, docs/TRD.md §8–9
--
-- Alur:
--   1. Trigger pada bookings/payments menulis baris outbox DI TRANSAKSI YANG SAMA dengan perubahan bisnis,
--      sehingga notifikasi hanya ada bila perubahan benar-benar tersimpan (commit).
--   2. idempotency_key unik per event → event yang sama tidak pernah diantrekan dua kali.
--   3. Worker (server) mengklaim baris dengan FOR UPDATE SKIP LOCKED (aman dijalankan paralel/berulang),
--      merender template, mengirim, lalu mencatat hasil. Retry terbatas dengan backoff eksponensial.
--   4. Pengingat (H-1, hari H) dijadwalkan saat booking terkonfirmasi; dijadwal ulang saat reschedule
--      dan di-SKIP bila booking dibatalkan/kedaluwarsa.
-- Kegagalan notifikasi tidak pernah membatalkan booking/pembayaran (trigger hanya INSERT ... ON CONFLICT DO NOTHING).

alter table public.notification_logs
  add column event_key text,
  add column scheduled_for timestamptz not null default now(),
  add column locked_at timestamptz,
  add column provider text;

create index notification_logs_due_idx on public.notification_logs (status, scheduled_for)
  where status in ('PENDING', 'FAILED', 'PROCESSING');
create index notification_logs_booking_idx on public.notification_logs (booking_id);

-- Nomor dimasking untuk tampilan admin: 6281234567890 → 6281****7890
create or replace function private.mask_phone(p text)
returns text language sql immutable set search_path = '' as $$
  select case when p is null or length(p) < 8 then '****'
              else left(regexp_replace(p, '\D', '', 'g'), 4) || '****' || right(regexp_replace(p, '\D', '', 'g'), 4) end
$$;

-- ---------------------------------------------------------------------------
-- Antrekan satu notifikasi (idempotent). Mengembalikan true bila baris baru dibuat.
-- ---------------------------------------------------------------------------
create or replace function private.enqueue_notification(
  p_event_key text,
  p_booking_id uuid,
  p_variant text default '',
  p_scheduled_for timestamptz default now()
)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  v_template text;
  v_patient uuid;
  v_phone text;
  v_id uuid;
begin
  select t.key into v_template
  from public.notification_rules r
  join public.notification_templates t on t.id = r.template_id and t.is_active
  where r.event_key = p_event_key and r.is_enabled;
  if v_template is null then return false; end if;   -- aturan nonaktif / template nonaktif

  select b.patient_id, pa.phone into v_patient, v_phone
  from public.bookings b join public.patients pa on pa.id = b.patient_id
  where b.id = p_booking_id;
  if v_patient is null then return false; end if;

  insert into public.notification_logs (
    booking_id, patient_id, channel, template_key, event_key, destination_masked,
    idempotency_key, status, scheduled_for
  ) values (
    p_booking_id, v_patient, 'whatsapp', v_template, p_event_key, private.mask_phone(v_phone),
    p_event_key || ':' || p_booking_id::text || case when p_variant <> '' then ':' || p_variant else '' end,
    'PENDING', p_scheduled_for
  )
  on conflict (idempotency_key) do nothing
  returning id into v_id;
  return v_id is not null;
end;
$$;

-- Jadwalkan pengingat untuk booking terkonfirmasi. Pengingat yang waktunya sudah lewat tidak dibuat.
create or replace function private.schedule_reminders(p_booking_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  b public.bookings;
  r record;
  v_at timestamptz;
begin
  select * into b from public.bookings where id = p_booking_id;
  if b.status <> 'CONFIRMED' then return; end if;
  for r in
    select event_key, coalesce(offset_minutes, 0) as off from public.notification_rules
    where event_key in ('appointment_reminder_1d', 'appointment_reminder_same_day') and is_enabled
  loop
    v_at := b.appointment_start + make_interval(mins => r.off);
    if v_at > now() then
      perform private.enqueue_notification(r.event_key, b.id, 'r' || b.reschedule_count, v_at);
    end if;
  end loop;
end;
$$;

-- Batalkan pengingat yang belum terkirim untuk sebuah booking.
create or replace function private.skip_pending_reminders(p_booking_id uuid, p_reason text)
returns void language sql volatile security definer set search_path = '' as $$
  update public.notification_logs
  set status = 'SKIPPED', last_error = p_reason, locked_at = null
  where booking_id = p_booking_id
    and event_key in ('appointment_reminder_1d', 'appointment_reminder_same_day')
    and status in ('PENDING', 'FAILED')
$$;

-- ---------------------------------------------------------------------------
-- Trigger: booking
-- ---------------------------------------------------------------------------
create or replace function public.notify_booking_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform private.enqueue_notification('booking_created', new.id);
    if new.status = 'CONFIRMED' then
      perform private.enqueue_notification('booking_confirmed', new.id);
      perform private.schedule_reminders(new.id);
    end if;
    return new;
  end if;

  if new.status is distinct from old.status then
    if new.status = 'CONFIRMED' then
      perform private.enqueue_notification('booking_confirmed', new.id);
      perform private.schedule_reminders(new.id);
    elsif new.status = 'CANCELLED' then
      perform private.enqueue_notification('booking_cancelled', new.id);
      perform private.skip_pending_reminders(new.id, 'Booking dibatalkan');
    elsif new.status in ('EXPIRED', 'NO_SHOW', 'COMPLETED', 'IN_PROGRESS', 'CHECKED_IN') then
      perform private.skip_pending_reminders(new.id, 'Status booking: ' || new.status);
    end if;
  end if;

  if new.appointment_start is distinct from old.appointment_start then
    perform private.enqueue_notification('booking_rescheduled', new.id, 'r' || new.reschedule_count);
    perform private.skip_pending_reminders(new.id, 'Dijadwalkan ulang');
    perform private.schedule_reminders(new.id);
  end if;
  return new;
end;
$$;

create trigger bookings_notify after insert or update of status, appointment_start on public.bookings
  for each row execute function public.notify_booking_change();

-- ---------------------------------------------------------------------------
-- Trigger: pembayaran
-- ---------------------------------------------------------------------------
create or replace function public.notify_payment_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Instruksi pembayaran: saat transaksi gateway pertama kali dibuat untuk payment ini.
  if new.snap_token is not null and old.snap_token is null then
    perform private.enqueue_notification('payment_instruction', new.booking_id, new.gateway_order_id);
  end if;
  if new.status = 'PAID' and old.status is distinct from 'PAID' then
    perform private.enqueue_notification('payment_success', new.booking_id, new.gateway_order_id);
  end if;
  return new;
end;
$$;

create trigger payments_notify after update of status, snap_token on public.payments
  for each row execute function public.notify_payment_change();

-- ---------------------------------------------------------------------------
-- Worker API (service_role)
-- ---------------------------------------------------------------------------
create or replace function public.claim_notifications(p_limit integer default 20)
returns table (id uuid, booking_id uuid, patient_id uuid, template_key text, event_key text, attempt_count integer)
language sql volatile security definer set search_path = '' as $$
  with due as (
    select n.id from public.notification_logs n
    where n.scheduled_for <= now()
      and (
        n.status = 'PENDING'
        or (n.status = 'FAILED' and (n.next_attempt_at is null or n.next_attempt_at <= now()))
        or (n.status = 'PROCESSING' and n.locked_at < now() - interval '10 minutes')  -- worker sebelumnya mati
      )
    order by n.scheduled_for
    limit least(greatest(p_limit, 1), 100)
    for update skip locked
  )
  update public.notification_logs n
  set status = 'PROCESSING', locked_at = now(), attempt_count = n.attempt_count + 1
  from due where n.id = due.id
  returning n.id, n.booking_id, n.patient_id, n.template_key, n.event_key, n.attempt_count
$$;

-- p_outcome: SENT (diterima provider) | SIMULATED | SKIPPED | RETRY (gagal sementara) | FAIL (gagal permanen)
create or replace function public.complete_notification(
  p_id uuid, p_outcome text, p_provider text, p_provider_message_id text, p_error text
)
returns public.notification_status
language plpgsql volatile security definer set search_path = '' as $$
declare
  n public.notification_logs;
  v_status public.notification_status;
  v_max constant integer := 5;
begin
  select * into n from public.notification_logs where id = p_id for update;
  if not found or n.status <> 'PROCESSING' then return null; end if;

  v_status := case
    when p_outcome = 'SENT' then 'SENT'
    when p_outcome = 'SIMULATED' then 'SIMULATED'
    when p_outcome = 'SKIPPED' then 'SKIPPED'
    when p_outcome = 'RETRY' and n.attempt_count < v_max then 'FAILED'
    else 'PERMANENT_FAILURE'
  end::public.notification_status;

  update public.notification_logs
  set status = v_status,
      provider = p_provider,
      provider_message_id = coalesce(left(p_provider_message_id, 100), provider_message_id),
      last_error = left(p_error, 300),
      sent_at = case when v_status in ('SENT', 'SIMULATED') then now() else sent_at end,
      locked_at = null,
      -- backoff: 2, 4, 8, 16 menit
      next_attempt_at = case when v_status = 'FAILED' then now() + make_interval(mins => power(2, n.attempt_count)::integer) else null end
  where id = p_id;
  return v_status;
end;
$$;

-- Admin: kirim ulang notifikasi gagal (baris yang sama → idempotency key tetap; percobaan direset).
create or replace function public.retry_notification(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  update public.notification_logs
  set status = 'PENDING', attempt_count = 0, next_attempt_at = null, locked_at = null, scheduled_for = now()
  where id = p_id and status in ('FAILED', 'PERMANENT_FAILURE');
  if not found then raise exception 'INVALID_STATUS'; end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Hak eksekusi
-- ---------------------------------------------------------------------------
revoke execute on function private.mask_phone(text), private.enqueue_notification(text, uuid, text, timestamptz),
  private.schedule_reminders(uuid), private.skip_pending_reminders(uuid, text)
  from public, anon, authenticated;
revoke execute on function public.notify_booking_change(), public.notify_payment_change(),
  public.claim_notifications(integer), public.complete_notification(uuid, text, text, text, text),
  public.retry_notification(uuid)
  from public, anon, authenticated;
grant execute on function public.claim_notifications(integer), public.complete_notification(uuid, text, text, text, text) to service_role;
grant execute on function public.retry_notification(uuid) to authenticated;
