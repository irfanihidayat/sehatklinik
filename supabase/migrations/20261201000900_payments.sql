-- SehatKlinik — pembayaran Midtrans (Fase 6)
-- Acuan: docs/TRD.md §7, docs/BOOKING_PAYMENT_RULES.md §4–5
--
-- Prinsip:
--   * Status pembayaran HANYA berubah lewat apply_payment_status (service_role: webhook / sinkronisasi
--     server dengan Get Status API) atau record_manual_refund (ADMIN, dengan audit).
--   * Idempotent: setiap event punya kunci unik (payment_events.provider_event_id); event yang sama
--     diproses sekali.
--   * Aman terhadap urutan acak: status "lebih final" tidak pernah ditimpa status yang lebih awal
--     (mis. pending yang datang setelah settlement diabaikan).
--   * Nominal & mata uang dari gateway wajib sama dengan payments.amount / currency.
--   * Pembayaran yang sukses setelah booking sudah ditutup (expired/cancelled) tetap dicatat PAID
--     (uang nyata diterima) dan ditandai perlu tindak lanjut (refund manual) — tidak diam-diam diabaikan.

alter table public.payments
  add column gateway_status text,
  add column snap_redirect_url text,
  add column refunded_amount numeric(12, 2) not null default 0 check (refunded_amount >= 0),
  add column refund_note text check (refund_note is null or char_length(refund_note) <= 500),
  add column needs_attention boolean not null default false;

comment on column public.payments.needs_attention is
  'True bila pembayaran berhasil setelah booking ditutup atau terjadi ketidaksesuaian; perlu tindakan admin.';

create index payments_attention_idx on public.payments (needs_attention) where needs_attention;

-- Peringkat status untuk menolak transisi mundur akibat notifikasi tidak berurutan.
create or replace function private.payment_rank(p public.payment_status)
returns integer language sql immutable set search_path = '' as $$
  select case p
    when 'UNPAID' then 0
    when 'PENDING' then 1
    when 'FAILED' then 2
    when 'EXPIRED' then 2
    when 'CANCELLED' then 2
    when 'PAID' then 3
    when 'PARTIALLY_REFUNDED' then 4
    when 'REFUNDED' then 5
  end
$$;

-- ---------------------------------------------------------------------------
-- Terapkan status dari gateway (dipanggil server setelah verifikasi signature + Get Status API)
-- ---------------------------------------------------------------------------
create or replace function public.apply_payment_status(
  p_order_id text,
  p_transaction_status text,
  p_fraud_status text,
  p_gross_amount numeric,
  p_currency text,
  p_transaction_id text,
  p_event_key text,          -- kunci idempotensi (mis. transaction_id:status:status_code)
  p_event_type text,         -- 'notification' | 'status_sync'
  p_payload_redacted jsonb,
  p_signature_valid boolean
)
returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  pay public.payments;
  bk public.bookings;
  v_event_id uuid;
  v_target public.payment_status;
  v_result text;
  v_status text := lower(coalesce(p_transaction_status, ''));
  v_fraud text := lower(coalesce(p_fraud_status, ''));
begin
  -- 1. Catat event (idempotensi)
  insert into public.payment_events (provider_event_id, event_type, payload_redacted, signature_valid)
  values (p_event_key, p_event_type, coalesce(p_payload_redacted, '{}'::jsonb), p_signature_valid)
  on conflict (provider_event_id) where provider_event_id is not null do nothing
  returning id into v_event_id;
  if v_event_id is null then return 'DUPLICATE'; end if;

  if not p_signature_valid then
    update public.payment_events set processed_at = now(), processing_result = 'INVALID_SIGNATURE' where id = v_event_id;
    return 'INVALID_SIGNATURE';
  end if;

  -- 2. Payment terkait (dikunci)
  select * into pay from public.payments where gateway_order_id = p_order_id for update;
  if not found then
    update public.payment_events set processed_at = now(), processing_result = 'UNKNOWN_ORDER' where id = v_event_id;
    return 'UNKNOWN_ORDER';
  end if;
  update public.payment_events set payment_id = pay.id where id = v_event_id;

  -- 3. Validasi nominal & mata uang
  if p_gross_amount is distinct from pay.amount or upper(coalesce(p_currency, 'IDR')) <> pay.currency then
    update public.payments set needs_attention = true where id = pay.id;
    update public.payment_events set processed_at = now(), processing_result = 'AMOUNT_MISMATCH' where id = v_event_id;
    return 'AMOUNT_MISMATCH';
  end if;

  -- 4. Pemetaan status Midtrans → status internal
  v_target := case
    when v_status = 'settlement' then 'PAID'
    when v_status = 'capture' and v_fraud in ('accept', '') then 'PAID'
    when v_status = 'capture' and v_fraud = 'challenge' then 'PENDING'
    when v_status = 'capture' then 'FAILED'
    when v_status in ('pending', 'authorize') then 'PENDING'
    when v_status in ('deny', 'failure') then 'FAILED'
    when v_status = 'cancel' then 'CANCELLED'
    when v_status = 'expire' then 'EXPIRED'
    when v_status = 'refund' then 'REFUNDED'
    when v_status = 'partial_refund' then 'PARTIALLY_REFUNDED'
    else null
  end::public.payment_status;

  if v_target is null then
    update public.payment_events set processed_at = now(), processing_result = 'UNSUPPORTED_STATUS' where id = v_event_id;
    return 'UNSUPPORTED_STATUS';
  end if;

  -- 5. Tolak transisi mundur (notifikasi tidak berurutan / berulang)
  if private.payment_rank(v_target) < private.payment_rank(pay.status)
     or (v_target = pay.status) then
    update public.payments set gateway_status = coalesce(gateway_status, v_status) where id = pay.id;
    update public.payment_events set processed_at = now(), processing_result = 'IGNORED_STALE' where id = v_event_id;
    return 'IGNORED_STALE';
  end if;

  update public.payments
  set status = v_target,
      gateway_status = v_status,
      gateway_transaction_id = coalesce(p_transaction_id, gateway_transaction_id),
      paid_at = case when v_target = 'PAID' then coalesce(paid_at, now()) else paid_at end
  where id = pay.id;
  v_result := 'APPLIED_' || v_target;

  -- 6. Dampak ke booking
  if v_target = 'PAID' then
    select * into bk from public.bookings where id = pay.booking_id for update;
    if bk.status = 'PENDING_PAYMENT' then
      perform set_config('app.status_reason', 'Pembayaran terverifikasi', true);
      update public.bookings set status = 'CONFIRMED', expires_at = null where id = bk.id;
      perform set_config('app.status_reason', '', true);
    elsif bk.status in ('EXPIRED', 'CANCELLED', 'NO_SHOW') then
      -- Uang diterima untuk booking yang sudah ditutup: wajib ditindaklanjuti admin.
      update public.payments set needs_attention = true where id = pay.id;
      v_result := 'PAID_BOOKING_CLOSED';
    end if;
  end if;

  update public.payment_events set processed_at = now(), processing_result = v_result where id = v_event_id;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Siapkan pembayaran online untuk booking milik pasien (dipanggil sebelum membuat Snap token)
-- ---------------------------------------------------------------------------
create or replace function public.prepare_payment(p_booking_id uuid)
returns table (
  payment_id uuid,
  order_id text,
  amount numeric,
  existing_token text,
  existing_redirect_url text,
  expires_at timestamptz,
  booking_code text,
  item_name text,
  customer_name text,
  customer_phone text,
  customer_email text
)
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_role public.app_role := private.current_app_role();
  bk public.bookings;
  pay public.payments;
  v_seq integer;
begin
  if v_role is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into bk from public.bookings where id = p_booking_id for update;
  if not found or (v_role = 'PATIENT' and bk.patient_id is distinct from private.current_patient_id())
     or v_role not in ('PATIENT', 'ADMIN', 'RECEPTIONIST') then
    raise exception 'BOOKING_NOT_FOUND';
  end if;
  if bk.status <> 'PENDING_PAYMENT' or (bk.expires_at is not null and bk.expires_at <= now()) then
    raise exception 'INVALID_STATUS';
  end if;

  select * into pay from public.payments p where p.booking_id = bk.id order by p.created_at desc limit 1 for update;
  if not found or pay.payment_type = 'ONSITE' then raise exception 'INVALID_STATUS'; end if;
  if pay.status = 'PAID' then raise exception 'ALREADY_PAID'; end if;

  -- Order ID Midtrans hanya dapat dipakai sekali: percobaan baru setelah gagal/kedaluwarsa → payment baru.
  if pay.status in ('FAILED', 'EXPIRED', 'CANCELLED') then
    select count(*) + 1 into v_seq from public.payments p where p.booking_id = bk.id;
    insert into public.payments (booking_id, gateway, gateway_order_id, amount, currency, payment_type, status)
    values (bk.id, pay.gateway, bk.booking_code || '-' || v_seq, pay.amount, pay.currency, pay.payment_type, 'UNPAID')
    returning * into pay;
  end if;

  return query
  select pay.id, pay.gateway_order_id, pay.amount, pay.snap_token, pay.snap_redirect_url, bk.expires_at, bk.booking_code,
         left(s.name, 50), pa.full_name, pa.phone, pa.email
  from public.services s, public.patients pa
  where s.id = bk.service_id and pa.id = bk.patient_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Refund manual (dicatat, bukan klaim refund gateway otomatis)
-- ---------------------------------------------------------------------------
create or replace function public.record_manual_refund(p_payment_id uuid, p_amount numeric, p_note text)
returns public.payment_status
language plpgsql volatile security definer set search_path = '' as $$
declare
  pay public.payments;
  v_total numeric(12, 2);
  v_status public.payment_status;
begin
  if not private.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_note is null or char_length(trim(p_note)) < 5 then raise exception 'REASON_REQUIRED'; end if;
  select * into pay from public.payments where id = p_payment_id for update;
  if not found then raise exception 'PAYMENT_NOT_FOUND'; end if;
  if pay.status not in ('PAID', 'PARTIALLY_REFUNDED') then raise exception 'INVALID_STATUS'; end if;
  v_total := pay.refunded_amount + p_amount;
  if p_amount is null or p_amount <= 0 or v_total > pay.amount then raise exception 'REFUND_AMOUNT_INVALID'; end if;

  v_status := case when v_total = pay.amount then 'REFUNDED' else 'PARTIALLY_REFUNDED' end;
  update public.payments
  set refunded_amount = v_total,
      status = v_status,
      needs_attention = false,
      refund_note = left(coalesce(refund_note || E'\n', '') || to_char(now() at time zone 'Asia/Jakarta', 'DD-MM-YYYY HH24:MI') || ' — ' || trim(p_note), 500)
  where id = pay.id;
  return v_status;
end;
$$;

-- ---------------------------------------------------------------------------
-- Hak eksekusi
-- ---------------------------------------------------------------------------
revoke execute on function private.payment_rank(public.payment_status) from public, anon, authenticated;
revoke execute on function public.apply_payment_status(text, text, text, numeric, text, text, text, text, jsonb, boolean),
  public.prepare_payment(uuid),
  public.record_manual_refund(uuid, numeric, text)
  from public, anon, authenticated;

-- Hanya proses server tepercaya (webhook / sinkronisasi status) yang dapat menerapkan status gateway.
grant execute on function public.apply_payment_status(text, text, text, numeric, text, text, text, text, jsonb, boolean) to service_role;
grant execute on function public.prepare_payment(uuid) to authenticated;
grant execute on function public.record_manual_refund(uuid, numeric, text) to authenticated;
