import "server-only";
import { getSessionProfile, requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

/*
 * Query booking. Semua memakai sesi pengguna sehingga RLS membatasi baris:
 * pasien → miliknya, dokter → appointment-nya, staf → semua.
 */

export type BookingStatus = Database["public"]["Enums"]["booking_status"];
export const ACTIVE_STATUSES: BookingStatus[] = ["PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS"];

const DETAIL_SELECT = `
  id, booking_code, status, appointment_start, appointment_end, price_snapshot, notes, expires_at,
  reschedule_count, created_at, doctor_id, service_id,
  services(name, duration_minutes),
  doctors(full_name, specialty),
  patients(id, patient_code, full_name, phone, email),
  payments(id, amount, payment_type, status, gateway, gateway_order_id, gateway_transaction_id, gateway_status, paid_at, created_at, refunded_amount, refund_note, needs_attention),
  booking_status_history(id, from_status, to_status, reason, created_at)
` as const;

/** Profil + record pasien untuk alur booking (null bila tidak login). */
export async function getPatientContext() {
  const profile = await getSessionProfile();
  if (!profile) return null;
  if (profile.role !== "PATIENT") return { profile, patient: null };
  const supabase = await createClient();
  const { data } = await supabase
    .from("patients")
    .select("id, full_name, phone, patient_code")
    .eq("profile_id", profile.id)
    .maybeSingle();
  return { profile, patient: data };
}

export async function listMyBookings() {
  await requireRole(["PATIENT"], "/patient/bookings");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select("id, booking_code, status, appointment_start, expires_at, services(name), doctors(full_name)")
    .order("appointment_start", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return data;
}

/** Detail booking untuk role apa pun; RLS memastikan hanya pemilik/dokter/staf yang mendapat baris. */
export async function getBookingDetail(id: string) {
  const profile = await getSessionProfile();
  if (!profile) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("bookings").select(DETAIL_SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    ...data,
    payments: [...data.payments].sort((a, b) => a.created_at.localeCompare(b.created_at)),
    booking_status_history: [...data.booking_status_history].sort((a, b) => a.created_at.localeCompare(b.created_at)),
  };
}
export type BookingDetail = NonNullable<Awaited<ReturnType<typeof getBookingDetail>>>;

export type AdminBookingFilters = {
  q?: string;
  status?: BookingStatus;
  doctorId?: string;
  serviceId?: string;
  from?: string; // YYYY-MM-DD (WIB)
  to?: string;
  page: number;
};

export const ADMIN_PAGE_SIZE = 20;

export async function listBookingsForStaff(f: AdminBookingFilters) {
  await requireRole(["ADMIN", "RECEPTIONIST"], "/admin/bookings");
  const supabase = await createClient();
  let q = supabase
    .from("bookings")
    .select(
      "id, booking_code, status, appointment_start, price_snapshot, services(name), doctors(full_name), patients!inner(full_name, patient_code)",
      { count: "exact" },
    );
  if (f.status) q = q.eq("status", f.status);
  if (f.doctorId) q = q.eq("doctor_id", f.doctorId);
  if (f.serviceId) q = q.eq("service_id", f.serviceId);
  if (f.from) q = q.gte("appointment_start", `${f.from}T00:00:00+07:00`);
  if (f.to) q = q.lt("appointment_start", new Date(new Date(`${f.to}T00:00:00+07:00`).getTime() + 86400e3).toISOString());
  if (f.q) {
    // PostgREST tidak dapat meng-OR-kan kolom tabel utama dengan tabel relasi, jadi arah
    // pencarian ditentukan dari bentuk input. Karakter khusus filter PostgREST dibuang.
    const term = f.q.replace(/[%,()*\\:]/g, " ").trim();
    if (/^SK\d/i.test(term)) q = q.ilike("booking_code", `%${term}%`);
    else if (/^P\d+$/i.test(term)) q = q.ilike("patients.patient_code", `%${term}%`);
    else if (term) q = q.ilike("patients.full_name", `%${term}%`);
  }
  const from = (f.page - 1) * ADMIN_PAGE_SIZE;
  const { data, error, count } = await q
    .order("appointment_start", { ascending: false })
    .range(from, from + ADMIN_PAGE_SIZE - 1);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}

export async function listFilterOptions() {
  await requireRole(["ADMIN", "RECEPTIONIST"]);
  const supabase = await createClient();
  const [doctors, services] = await Promise.all([
    supabase.from("doctors").select("id, full_name").order("full_name"),
    supabase.from("services").select("id, name").order("name"),
  ]);
  return { doctors: doctors.data ?? [], services: services.data ?? [] };
}

/** Appointment dokter yang login (RLS: hanya miliknya), dari hari ini (WIB) ke depan. */
export async function listDoctorAppointments(fromDate: string) {
  await requireRole(["DOCTOR"], "/doctor");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("bookings")
    .select("id, booking_code, status, appointment_start, appointment_end, services(name), patients(full_name)")
    .gte("appointment_start", `${fromDate}T00:00:00+07:00`)
    .in("status", ["CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED", "PENDING_PAYMENT"])
    .order("appointment_start")
    .limit(100);
  if (error) throw new Error(error.message);
  return data;
}
