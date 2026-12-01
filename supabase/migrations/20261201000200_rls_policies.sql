-- SehatKlinik — RLS, grants, dan helper otorisasi (Fase 2)
-- Acuan: docs/DATABASE_ERD.md §4
--
-- Prinsip:
--   * RLS aktif di SEMUA tabel public.
--   * Grant eksplisit (least privilege); default grant Supabase dicabut dulu.
--   * Perubahan status booking & pembayaran TIDAK diizinkan dari client
--     (tidak ada policy UPDATE untuk patient/receptionist); dilakukan oleh fungsi
--     server/RPC pada fase berikutnya.
--   * Helper role berada di schema `private` (tidak diekspos PostgREST).

create schema if not exists private;
grant usage on schema private to anon, authenticated;

-- Role aktif pemanggil; NULL bila anonim atau profil nonaktif.
create or replace function private.current_app_role()
returns public.app_role language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id = (select auth.uid()) and p.is_active
$$;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_app_role() = 'ADMIN', false)
$$;

create or replace function private.is_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_app_role() in ('ADMIN', 'RECEPTIONIST'), false)
$$;

create or replace function private.current_patient_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select pa.id from public.patients pa
  join public.profiles p on p.id = pa.profile_id and p.is_active
  where pa.profile_id = (select auth.uid())
$$;

create or replace function private.current_doctor_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select d.id from public.doctors d
  join public.profiles p on p.id = d.profile_id and p.is_active and p.role = 'DOCTOR'
  where d.profile_id = (select auth.uid())
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Grants: cabut default, beri eksplisit
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.log_booking_status_change() from public, anon, authenticated;

-- Publik (anon + authenticated) — baris tetap dibatasi RLS.
grant select on public.doctors, public.services, public.doctor_services,
  public.doctor_schedules, public.schedule_exceptions, public.site_pages,
  public.site_settings, public.clinic_rules
  to anon, authenticated;

-- Authenticated — baris dibatasi RLS.
grant select on public.profiles, public.patients, public.doctor_private, public.bookings,
  public.booking_status_history, public.payments, public.payment_events,
  public.notification_templates, public.notification_rules, public.notification_logs,
  public.audit_logs
  to authenticated;

-- Update terbatas kolom: pengguna TIDAK dapat mengubah role/is_active miliknya.
grant update (full_name, phone) on public.profiles to authenticated;
grant insert, update (full_name, phone, email, date_of_birth, gender) on public.patients to authenticated;
grant usage on sequence public.patient_code_seq to authenticated;

-- Admin CRUD katalog/konfigurasi (RLS membatasi ke ADMIN).
grant insert, update, delete on public.doctors, public.doctor_private, public.services,
  public.doctor_services, public.doctor_schedules, public.schedule_exceptions,
  public.notification_templates, public.notification_rules,
  public.site_pages, public.site_settings, public.clinic_rules
  to authenticated;
grant delete on public.patients to authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create policy profiles_select_self_or_staff on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- patients
-- ---------------------------------------------------------------------------
create policy patients_select on public.patients for select to authenticated
  using (
    profile_id = (select auth.uid())
    or (select private.is_staff())
    or exists (
      select 1 from public.bookings b
      where b.patient_id = patients.id and b.doctor_id = (select private.current_doctor_id())
    )
  );
-- Pasien boleh membuat record miliknya sendiri satu kali (unique profile_id); staf boleh mendaftarkan pasien.
create policy patients_insert on public.patients for insert to authenticated
  with check (
    (profile_id = (select auth.uid()) and (select private.current_app_role()) = 'PATIENT')
    or (select private.is_staff())
  );
create policy patients_update on public.patients for update to authenticated
  using (profile_id = (select auth.uid()) or (select private.is_staff()))
  with check (profile_id = (select auth.uid()) or (select private.is_staff()));
create policy patients_delete_admin on public.patients for delete to authenticated
  using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- Katalog publik: doctors, services, doctor_services, schedules, exceptions
-- ---------------------------------------------------------------------------
create policy doctors_select on public.doctors for select to anon, authenticated
  using (is_active or (select private.is_staff()) or profile_id = (select auth.uid()));
create policy doctors_admin_write on public.doctors for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy doctor_private_select on public.doctor_private for select to authenticated
  using ((select private.is_staff()) or doctor_id = (select private.current_doctor_id()));
create policy doctor_private_admin_write on public.doctor_private for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy services_select on public.services for select to anon, authenticated
  using (is_active or (select private.is_staff()));
create policy services_admin_write on public.services for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy doctor_services_select on public.doctor_services for select to anon, authenticated
  using (
    (select private.is_staff())
    or exists (
      select 1 from public.doctors d join public.services s on s.id = doctor_services.service_id
      where d.id = doctor_services.doctor_id and d.is_active and s.is_active
    )
  );
create policy doctor_services_admin_write on public.doctor_services for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy doctor_schedules_select on public.doctor_schedules for select to anon, authenticated
  using (
    (select private.is_staff())
    or doctor_id = (select private.current_doctor_id())
    or (is_active and exists (select 1 from public.doctors d where d.id = doctor_id and d.is_active))
  );
create policy doctor_schedules_admin_write on public.doctor_schedules for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy schedule_exceptions_select on public.schedule_exceptions for select to anon, authenticated
  using (true);
create policy schedule_exceptions_admin_write on public.schedule_exceptions for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- bookings & history — read only dari client (write lewat RPC/server)
-- ---------------------------------------------------------------------------
create policy bookings_select on public.bookings for select to authenticated
  using (
    patient_id = (select private.current_patient_id())
    or doctor_id = (select private.current_doctor_id())
    or (select private.is_staff())
  );

create policy booking_status_history_select on public.booking_status_history for select to authenticated
  using (
    exists (
      select 1 from public.bookings b where b.id = booking_id and (
        b.patient_id = (select private.current_patient_id())
        or b.doctor_id = (select private.current_doctor_id())
        or (select private.is_staff())
      )
    )
  );

-- ---------------------------------------------------------------------------
-- payments — read only dari client; status hanya diubah webhook/proses admin di server
-- ---------------------------------------------------------------------------
create policy payments_select on public.payments for select to authenticated
  using (
    (select private.is_staff())
    or exists (
      select 1 from public.bookings b
      where b.id = booking_id and b.patient_id = (select private.current_patient_id())
    )
  );

create policy payment_events_select_admin on public.payment_events for select to authenticated
  using ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- notifications
-- ---------------------------------------------------------------------------
create policy notification_templates_select on public.notification_templates for select to authenticated
  using ((select private.is_staff()));
create policy notification_templates_admin_write on public.notification_templates for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy notification_rules_select on public.notification_rules for select to authenticated
  using ((select private.is_staff()));
create policy notification_rules_admin_write on public.notification_rules for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy notification_logs_select on public.notification_logs for select to authenticated
  using ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- CMS / settings / rules / audit
-- ---------------------------------------------------------------------------
create policy site_pages_select on public.site_pages for select to anon, authenticated
  using (status = 'PUBLISHED' or (select private.is_admin()));
create policy site_pages_admin_write on public.site_pages for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy site_settings_select on public.site_settings for select to anon, authenticated
  using (is_public or (select private.is_staff()));
create policy site_settings_admin_write on public.site_settings for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Aturan klinik bukan secret dan dibutuhkan UI pasien (mis. boleh batal/reschedule).
create policy clinic_rules_select on public.clinic_rules for select to anon, authenticated
  using (true);
create policy clinic_rules_admin_write on public.clinic_rules for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy audit_logs_select_admin on public.audit_logs for select to authenticated
  using ((select private.is_admin()));

-- Tabel baru di masa depan tidak otomatis terbuka untuk anon/authenticated.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated, public;
