-- Supabase Auth (GoTrue) meng-INSERT auth.users terlebih dulu lalu mengisi raw_app_meta_data
-- lewat UPDATE, sehingga trigger INSERT tidak melihat `app_role`. Trigger ini menyinkronkan
-- role saat app_metadata berubah. app_metadata hanya dapat diubah oleh service role
-- (bukan oleh pengguna), sehingga aman dijadikan sumber role.
create or replace function public.sync_role_from_app_metadata()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_new text := new.raw_app_meta_data ->> 'app_role';
begin
  if v_new is null
     or v_new not in ('ADMIN', 'RECEPTIONIST', 'DOCTOR', 'PATIENT')
     or v_new is not distinct from (old.raw_app_meta_data ->> 'app_role') then
    return new;
  end if;

  update public.profiles set role = v_new::public.app_role where id = new.id;

  -- Akun staf tidak memerlukan record pasien yang dibuat otomatis saat signup,
  -- selama record itu belum pernah dipakai untuk booking.
  if v_new <> 'PATIENT' then
    delete from public.patients pa
    where pa.profile_id = new.id
      and not exists (select 1 from public.bookings b where b.patient_id = pa.id);
  end if;

  return new;
end;
$$;

revoke execute on function public.sync_role_from_app_metadata() from public, anon, authenticated;

create trigger on_auth_user_app_metadata_updated
  after update of raw_app_meta_data on auth.users
  for each row execute function public.sync_role_from_app_metadata();
