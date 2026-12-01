-- service_role dipakai proses server tepercaya (webhook, cron, admin action, script staf).
-- Project ini tidak memberi grant otomatis untuk tabel baru, sehingga grant harus eksplisit.
-- service_role melewati RLS (BYPASSRLS) tetapi tetap butuh privilege tabel.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema private to service_role;

alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
