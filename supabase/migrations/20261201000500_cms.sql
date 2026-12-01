-- SehatKlinik — CMS (Fase 3)
-- Acuan: docs/WHATSAPP_CMS_RULES.md §6, docs/UI_UX_SPEC.md §3.13

-- ---------------------------------------------------------------------------
-- FAQ
-- ---------------------------------------------------------------------------
create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null check (char_length(question) between 3 and 300),
  answer text not null check (char_length(answer) between 1 and 4000),
  sort_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index faqs_published_sort_idx on public.faqs (is_published, sort_order);
create trigger set_updated_at before update on public.faqs
  for each row execute function public.set_updated_at();

alter table public.faqs enable row level security;
grant select on public.faqs to anon, authenticated;
grant insert, update, delete on public.faqs to authenticated;

create policy faqs_select on public.faqs for select to anon, authenticated
  using (is_published or (select private.is_admin()));
create policy faqs_admin_write on public.faqs for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- Halaman sistem: slug tetap, tidak boleh dihapus/diganti slug.
-- ---------------------------------------------------------------------------
alter table public.site_pages add column is_system boolean not null default false;

create or replace function public.protect_system_pages()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and old.is_system then
    raise exception 'Halaman sistem tidak dapat dihapus' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and old.is_system and (new.slug <> old.slug or not new.is_system) then
    raise exception 'Slug halaman sistem tidak dapat diubah' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger site_pages_protect_system before update or delete on public.site_pages
  for each row execute function public.protect_system_pages();

-- published_at diisi otomatis saat pertama kali dipublikasikan.
create or replace function public.set_page_published_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'PUBLISHED' and (tg_op = 'INSERT' or old.status <> 'PUBLISHED') then
    new.published_at := now();
  end if;
  return new;
end;
$$;
create trigger site_pages_published_at before insert or update of status on public.site_pages
  for each row execute function public.set_page_published_at();

insert into public.site_pages (slug, title, is_system, content_json) values
  ('tentang', 'Tentang Klinik', true, '{"version":1,"source":""}'),
  ('syarat-ketentuan', 'Syarat & Ketentuan', true, '{"version":1,"source":""}'),
  ('kebijakan-privasi', 'Kebijakan Privasi', true, '{"version":1,"source":""}')
on conflict (slug) do update set is_system = true;

-- ---------------------------------------------------------------------------
-- Settings terstruktur (menggantikan key clinic.* terpisah dari seed awal)
-- ---------------------------------------------------------------------------
delete from public.site_settings where key in ('clinic.name', 'clinic.address', 'clinic.phone', 'clinic.timezone');

insert into public.site_settings (key, value_json, is_public) values
  ('clinic.profile', '{"name":"SehatKlinik","address":"","phone":"","whatsapp":"","email":"","hours":""}', true),
  ('home.hero', '{"title":"Booking janji temu klinik, lebih mudah.","subtitle":"Pilih layanan, dokter, dan jadwal yang sesuai tanpa antre telepon.","imagePath":null,"imageAlt":""}', true),
  ('home.highlights', '{"items":[]}', true),
  ('seo.default', '{"title":"SehatKlinik","description":"Booking janji temu klinik secara online."}', true)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Storage: bucket media publik (baca publik via CDN, tulis hanya ADMIN)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('public-media', 'public-media', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy public_media_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'public-media' and (select private.is_admin()));
create policy public_media_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'public-media' and (select private.is_admin()));
create policy public_media_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'public-media' and (select private.is_admin()))
  with check (bucket_id = 'public-media' and (select private.is_admin()));
create policy public_media_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'public-media' and (select private.is_admin()));
