-- SehatKlinik — pencatatan & penguncian job terjadwal (Fase 9)
-- Acuan: docs/TRD.md §9
--
--   * Setiap pemanggilan cron mencatat satu baris job_runs (mulai, selesai, status, ringkasan, error).
--   * Hanya satu run RUNNING per job (unique partial index) → pemanggilan bersamaan/tumpang tindih
--     dilewati (SKIPPED), bukan diproses dua kali.
--   * Run yang macet (RUNNING > 15 menit, mis. fungsi timeout) ditandai FAILED agar job berikutnya dapat berjalan.

create type public.job_status as enum ('RUNNING', 'SUCCEEDED', 'FAILED', 'SKIPPED');

create table public.job_runs (
  id uuid primary key default gen_random_uuid(),
  job text not null check (job ~ '^[a-z0-9_]+$'),
  status public.job_status not null default 'RUNNING',
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  summary jsonb,
  error text check (error is null or char_length(error) <= 500)
);
create unique index job_runs_one_running_idx on public.job_runs (job) where status = 'RUNNING';
create index job_runs_job_started_idx on public.job_runs (job, started_at desc);

alter table public.job_runs enable row level security;
grant select on public.job_runs to authenticated;
create policy job_runs_select_admin on public.job_runs for select to authenticated using ((select private.is_admin()));

-- Mulai run. NULL bila run lain untuk job yang sama masih berjalan.
create or replace function public.start_job_run(p_job text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_id uuid;
begin
  update public.job_runs
  set status = 'FAILED', finished_at = now(), error = 'Ditandai gagal: tidak selesai dalam 15 menit'
  where job = p_job and status = 'RUNNING' and started_at < now() - interval '15 minutes';

  begin
    insert into public.job_runs (job) values (p_job) returning id into v_id;
  exception when unique_violation then
    insert into public.job_runs (job, status, finished_at, error)
    values (p_job, 'SKIPPED', now(), 'Run lain masih berjalan');
    return null;
  end;
  return v_id;
end;
$$;

create or replace function public.finish_job_run(p_id uuid, p_ok boolean, p_summary jsonb, p_error text)
returns void language sql volatile security definer set search_path = '' as $$
  update public.job_runs
  set status = case when p_ok then 'SUCCEEDED' else 'FAILED' end::public.job_status,
      finished_at = now(), summary = p_summary, error = left(p_error, 500)
  where id = p_id and status = 'RUNNING'
$$;

-- Bersihkan riwayat lama (dipanggil oleh job kedaluwarsa); simpan 30 hari.
create or replace function public.prune_job_runs()
returns integer language sql volatile security definer set search_path = '' as $$
  with d as (delete from public.job_runs where started_at < now() - interval '30 days' and status <> 'RUNNING' returning 1)
  select count(*)::integer from d
$$;

revoke execute on function public.start_job_run(text), public.finish_job_run(uuid, boolean, jsonb, text), public.prune_job_runs()
  from public, anon, authenticated;
grant execute on function public.start_job_run(text), public.finish_job_run(uuid, boolean, jsonb, text), public.prune_job_runs()
  to service_role;
