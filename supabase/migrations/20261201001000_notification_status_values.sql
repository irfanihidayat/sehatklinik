-- Status tambahan outbox notifikasi (file terpisah: nilai enum baru tidak boleh dipakai di transaksi yang sama).
--   SKIPPED   : tidak relevan lagi saat akan dikirim (mis. pengingat untuk booking yang sudah dibatalkan)
--   SIMULATED : mode uji tanpa token provider — TIDAK dikirim ke pasien
alter type public.notification_status add value if not exists 'SKIPPED';
alter type public.notification_status add value if not exists 'SIMULATED';
