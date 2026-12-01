-- SehatKlinik — core schema (Fase 2)
-- Acuan: docs/DATABASE_ERD.md, docs/BOOKING_PAYMENT_RULES.md
--
-- Konvensi:
--   * Semua timestamp = timestamptz (UTC di DB); jadwal klinik diinterpretasikan di Asia/Jakarta.
--   * doctor_schedules.day_of_week: 0 = Minggu ... 6 = Sabtu (sama dengan EXTRACT(DOW) PostgreSQL).
--   * Tabel tidak punya GRANT default yang longgar: hak akses diberikan eksplisit di migration RLS.

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('ADMIN', 'RECEPTIONIST', 'DOCTOR', 'PATIENT');

create type public.booking_status as enum (
  'PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS',
  'COMPLETED', 'CANCELLED', 'NO_SHOW', 'EXPIRED'
);

create type public.payment_status as enum (
  'UNPAID', 'PENDING', 'PAID', 'FAILED', 'EXPIRED', 'CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED'
);

create type public.payment_type as enum ('FULL', 'DEPOSIT', 'ONSITE');
create type public.page_status as enum ('DRAFT', 'PUBLISHED');
create type public.notification_status as enum ('PENDING', 'PROCESSING', 'SENT', 'FAILED', 'PERMANENT_FAILURE');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Identity
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone text check (phone is null or phone ~ '^\+?[0-9]{8,16}$'),
  role public.app_role not null default 'PATIENT',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence public.patient_code_seq;

create table public.patients (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  patient_code text not null unique
    default ('P' || lpad(nextval('public.patient_code_seq')::text, 6, '0')),
  full_name text not null check (char_length(full_name) between 1 and 120),
  phone text not null check (phone ~ '^\+?[0-9]{8,16}$'),
  email text check (email is null or char_length(email) <= 254),
  date_of_birth date check (date_of_birth is null or date_of_birth <= current_date),
  gender text check (gender is null or gender in ('L', 'P')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.patients is
  'Data operasional pasien saja. JANGAN tambahkan diagnosis/riwayat medis (PRD §3).';

-- ---------------------------------------------------------------------------
-- Clinic catalogue
-- ---------------------------------------------------------------------------
create table public.doctors (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  full_name text not null check (char_length(full_name) between 1 and 120),
  specialty text not null check (char_length(specialty) between 1 and 120),
  bio text check (bio is null or char_length(bio) <= 4000),
  photo_path text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- license_number dipisah dari `doctors` karena `doctors` dapat dibaca publik.
-- (ERD: "license_number, access restricted").
create table public.doctor_private (
  doctor_id uuid primary key references public.doctors (id) on delete cascade,
  license_number text check (license_number is null or char_length(license_number) <= 64),
  updated_at timestamptz not null default now()
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text check (description is null or char_length(description) <= 4000),
  duration_minutes integer not null check (duration_minutes between 5 and 480),
  price numeric(12, 2) not null check (price >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.doctor_services (
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  service_id uuid not null references public.services (id) on delete cascade,
  primary key (doctor_id, service_id)
);
create index doctor_services_service_idx on public.doctor_services (service_id);

create table public.doctor_schedules (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors (id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  slot_interval_minutes integer not null default 30 check (slot_interval_minutes between 5 and 240),
  is_active boolean not null default true,
  effective_from date,
  effective_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (start_time < end_time),
  check (effective_from is null or effective_until is null or effective_from <= effective_until)
);
create index doctor_schedules_doctor_day_idx on public.doctor_schedules (doctor_id, day_of_week);

create table public.schedule_exceptions (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid references public.doctors (id) on delete cascade, -- null = seluruh klinik
  exception_date date not null,
  start_time time,
  end_time time,
  is_closed boolean not null default true,
  reason text check (reason is null or char_length(reason) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((start_time is null) = (end_time is null)),
  check (start_time is null or start_time < end_time)
);
create index schedule_exceptions_date_idx on public.schedule_exceptions (exception_date, doctor_id);

-- ---------------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_code text not null unique,
  patient_id uuid not null references public.patients (id) on delete restrict,
  doctor_id uuid not null references public.doctors (id) on delete restrict,
  service_id uuid not null references public.services (id) on delete restrict,
  appointment_start timestamptz not null,
  appointment_end timestamptz not null,
  status public.booking_status not null default 'PENDING_PAYMENT',
  price_snapshot numeric(12, 2) not null check (price_snapshot >= 0),
  notes text check (notes is null or char_length(notes) <= 500),
  reschedule_count integer not null default 0 check (reschedule_count >= 0),
  expires_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (appointment_start < appointment_end),
  -- Strategi anti double-booking (TRD §6): durasi layanan bervariasi, sehingga dipakai
  -- exclusion constraint atas rentang waktu per dokter. Hanya status "aktif" yang
  -- memegang slot; CANCELLED/EXPIRED/NO_SHOW/COMPLETED melepas slot otomatis.
  -- Konsekuensi: kapasitas efektif 1 pasien per dokter per rentang waktu
  -- (rule `max_patients_per_slot` > 1 belum didukung dan harus divalidasi = 1).
  constraint bookings_no_doctor_overlap exclude using gist (
    doctor_id with =,
    tstzrange(appointment_start, appointment_end, '[)') with &&
  ) where (status in ('PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'IN_PROGRESS'))
);
comment on column public.bookings.notes is 'Catatan operasional singkat. BUKAN rekam medis.';
create index bookings_doctor_start_status_idx on public.bookings (doctor_id, appointment_start, status);
create index bookings_patient_start_idx on public.bookings (patient_id, appointment_start desc);
create index bookings_status_expires_idx on public.bookings (status, expires_at);

create table public.booking_status_history (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  from_status public.booking_status,
  to_status public.booking_status not null,
  actor_profile_id uuid references public.profiles (id) on delete set null,
  reason text check (reason is null or char_length(reason) <= 500),
  created_at timestamptz not null default now()
);
create index booking_status_history_booking_idx on public.booking_status_history (booking_id, created_at);

-- PRD §7: semua perubahan status dicatat. Aktor diambil dari JWT bila ada.
create or replace function public.log_booking_status_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.booking_status_history (booking_id, from_status, to_status, actor_profile_id)
    values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status, auth.uid());
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Payments
-- ---------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete restrict,
  gateway text not null default 'midtrans',
  gateway_order_id text not null unique,
  gateway_transaction_id text,
  amount numeric(12, 2) not null check (amount >= 0),
  currency char(3) not null default 'IDR',
  payment_type public.payment_type not null,
  status public.payment_status not null default 'UNPAID',
  snap_token text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_booking_status_idx on public.payments (booking_id, status);

create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid references public.payments (id) on delete set null,
  provider_event_id text,
  event_type text not null,
  payload_redacted jsonb not null default '{}'::jsonb,
  signature_valid boolean not null,
  processed_at timestamptz,
  processing_result text,
  created_at timestamptz not null default now()
);
create index payment_events_payment_created_idx on public.payment_events (payment_id, created_at);
create unique index payment_events_provider_event_uidx
  on public.payment_events (provider_event_id) where provider_event_id is not null;

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create table public.notification_templates (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z0-9_]+$'),
  name text not null,
  channel text not null default 'whatsapp' check (channel in ('whatsapp')),
  body text not null check (char_length(body) between 1 and 4096),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notification_rules (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique check (event_key ~ '^[a-z0-9_]+$'),
  is_enabled boolean not null default true,
  offset_minutes integer,
  template_id uuid references public.notification_templates (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings (id) on delete set null,
  patient_id uuid references public.patients (id) on delete set null,
  channel text not null default 'whatsapp',
  template_key text not null,
  destination_masked text,
  provider_message_id text,
  idempotency_key text not null unique,
  status public.notification_status not null default 'PENDING',
  attempt_count integer not null default 0 check (attempt_count >= 0),
  next_attempt_at timestamptz,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notification_logs_status_created_idx on public.notification_logs (status, created_at);

-- ---------------------------------------------------------------------------
-- CMS, settings, rules, audit
-- ---------------------------------------------------------------------------
create table public.site_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 200),
  content_json jsonb not null default '{}'::jsonb,
  meta_title text check (meta_title is null or char_length(meta_title) <= 70),
  meta_description text check (meta_description is null or char_length(meta_description) <= 170),
  status public.page_status not null default 'DRAFT',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.site_settings (
  key text primary key check (key ~ '^[a-z0-9_.]+$'),
  value_json jsonb not null,
  -- Hanya setting dengan is_public = true yang boleh dibaca anonim. JANGAN simpan secret di sini.
  is_public boolean not null default false,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.clinic_rules (
  key text primary key check (key ~ '^[a-z0-9_]+$'),
  value_json jsonb not null,
  description text,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_profile_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  before_json jsonb,
  after_json jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at desc);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'patients', 'doctors', 'doctor_private', 'services', 'doctor_schedules',
    'bookings', 'payments', 'notification_templates', 'notification_rules',
    'notification_logs', 'site_pages'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()', t);
  end loop;
end;
$$;

create trigger site_settings_updated_at before update on public.site_settings
  for each row execute function public.set_updated_at();
create trigger clinic_rules_updated_at before update on public.clinic_rules
  for each row execute function public.set_updated_at();

create trigger bookings_status_history after insert or update of status on public.bookings
  for each row execute function public.log_booking_status_change();

-- Signup → profile (+ patient record untuk role PATIENT).
-- Role HANYA dibaca dari raw_app_meta_data (hanya bisa diisi service role),
-- tidak pernah dari raw_user_meta_data (bisa diisi browser saat signUp).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_role public.app_role := 'PATIENT';
  v_name text := left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120);
  v_phone text := nullif(new.raw_user_meta_data ->> 'phone', '');
begin
  if new.raw_app_meta_data ->> 'app_role' in ('ADMIN', 'RECEPTIONIST', 'DOCTOR', 'PATIENT') then
    v_role := (new.raw_app_meta_data ->> 'app_role')::public.app_role;
  end if;

  if v_phone is not null and v_phone !~ '^\+?[0-9]{8,16}$' then
    v_phone := null;
  end if;

  insert into public.profiles (id, full_name, phone, role)
  values (new.id, v_name, v_phone, v_role);

  if v_role = 'PATIENT' and v_phone is not null and v_name <> '' then
    insert into public.patients (profile_id, full_name, phone, email)
    values (new.id, v_name, v_phone, new.email);
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
