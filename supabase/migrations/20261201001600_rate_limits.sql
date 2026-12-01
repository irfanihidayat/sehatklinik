-- SehatKlinik — rate limiting (Fase 10, docs/TRD.md §10)
-- Penghitung jendela tetap di database (berlaku lintas instance serverless).
-- Kunci disimpan sebagai hash SHA-256 (tidak menyimpan IP/email mentah).

create table public.rate_limits (
  key_hash text not null check (key_hash ~ '^[0-9a-f]{64}$'),
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (key_hash, window_start)
);
alter table public.rate_limits enable row level security;  -- tanpa policy: hanya service_role

-- true = diizinkan. Atomik (INSERT … ON CONFLICT DO UPDATE).
create or replace function public.rate_limit_hit(p_key_hash text, p_limit integer, p_window_seconds integer)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into public.rate_limits (key_hash, window_start) values (p_key_hash, v_window)
  on conflict (key_hash, window_start) do update set hits = public.rate_limits.hits + 1
  returning hits into v_hits;
  return v_hits <= p_limit;
end;
$$;

-- Dibersihkan oleh job kedaluwarsa (jendela terpanjang 1 jam).
create or replace function public.prune_rate_limits()
returns integer language sql volatile security definer set search_path = '' as $$
  with d as (delete from public.rate_limits where window_start < now() - interval '2 hours' returning 1)
  select count(*)::integer from d
$$;

revoke execute on function public.rate_limit_hit(text, integer, integer), public.prune_rate_limits() from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer), public.prune_rate_limits() to service_role;
