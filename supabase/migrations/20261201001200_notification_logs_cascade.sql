-- Log notifikasi mengikuti booking-nya. Booking tidak pernah dihapus oleh aplikasi
-- (payments ON DELETE RESTRICT); ini mencegah log yatim saat data uji/dev dihapus.
alter table public.notification_logs drop constraint notification_logs_booking_id_fkey;
alter table public.notification_logs add constraint notification_logs_booking_id_fkey
  foreign key (booking_id) references public.bookings (id) on delete cascade;
