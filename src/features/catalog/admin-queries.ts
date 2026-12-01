import "server-only";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/* Data Access Layer katalog & jadwal: setiap fungsi memverifikasi ADMIN; RLS tetap berlaku. */
async function adminClient() {
  await requireRole(["ADMIN"]);
  return createClient();
}

export async function listServices() {
  const supabase = await adminClient();
  const { data, error } = await supabase
    .from("services")
    .select("id, name, slug, duration_minutes, price, is_active, sort_order, doctor_services(count)")
    .order("sort_order")
    .order("name");
  if (error) throw new Error(error.message);
  return data.map((s) => ({ ...s, doctorCount: s.doctor_services[0]?.count ?? 0 }));
}

export async function getService(id: string) {
  const supabase = await adminClient();
  const { data, error } = await supabase
    .from("services")
    .select("*, doctor_services(doctor_id)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function listDoctors() {
  const supabase = await adminClient();
  const { data, error } = await supabase
    .from("doctors")
    .select("id, full_name, specialty, is_active, profile_id, doctor_services(count), doctor_schedules(count)")
    .order("full_name");
  if (error) throw new Error(error.message);
  return data.map((d) => ({
    ...d,
    serviceCount: d.doctor_services[0]?.count ?? 0,
    scheduleCount: d.doctor_schedules[0]?.count ?? 0,
  }));
}

export async function getDoctor(id: string) {
  const supabase = await adminClient();
  const { data, error } = await supabase
    .from("doctors")
    .select("*, doctor_private(license_number), doctor_services(service_id)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

/** Pilihan layanan untuk penugasan dokter (aktif & nonaktif). */
export async function listServiceOptions() {
  const supabase = await adminClient();
  const { data, error } = await supabase.from("services").select("id, name, is_active, duration_minutes").order("name");
  if (error) throw new Error(error.message);
  return data;
}

export async function listDoctorOptions() {
  const supabase = await adminClient();
  const { data, error } = await supabase.from("doctors").select("id, full_name, is_active").order("full_name");
  if (error) throw new Error(error.message);
  return data;
}

/** Akun ber-role DOCTOR yang belum terhubung ke data dokter lain (+ akun milik dokter ini). */
export async function listLinkableDoctorAccounts(doctorId?: string) {
  const supabase = await adminClient();
  const [{ data: profiles, error }, { data: linked }] = await Promise.all([
    supabase.from("profiles").select("id, full_name").eq("role", "DOCTOR").eq("is_active", true).order("full_name"),
    supabase.from("doctors").select("id, profile_id").not("profile_id", "is", null),
  ]);
  if (error) throw new Error(error.message);
  const taken = new Set((linked ?? []).filter((d) => d.id !== doctorId).map((d) => d.profile_id));
  return profiles.filter((p) => !taken.has(p.id));
}

export async function getDoctorSchedule(doctorId: string, fromDate: string) {
  const supabase = await adminClient();
  const [doctor, schedules, exceptions] = await Promise.all([
    supabase.from("doctors").select("id, full_name, specialty, is_active").eq("id", doctorId).maybeSingle(),
    supabase
      .from("doctor_schedules")
      .select("id, day_of_week, start_time, end_time, slot_interval_minutes, is_active, effective_from, effective_until")
      .eq("doctor_id", doctorId)
      .order("day_of_week")
      .order("start_time"),
    supabase
      .from("schedule_exceptions")
      .select("id, exception_date, start_time, end_time, is_closed, reason")
      .eq("doctor_id", doctorId)
      .gte("exception_date", fromDate)
      .order("exception_date")
      .limit(100),
  ]);
  for (const r of [doctor, schedules, exceptions]) if (r.error) throw new Error(r.error.message);
  if (!doctor.data) return null;
  return { doctor: doctor.data, schedules: schedules.data!, exceptions: exceptions.data! };
}

export async function listClinicExceptions(fromDate: string) {
  const supabase = await adminClient();
  const { data, error } = await supabase
    .from("schedule_exceptions")
    .select("id, exception_date, start_time, end_time, is_closed, reason")
    .is("doctor_id", null)
    .gte("exception_date", fromDate)
    .order("exception_date")
    .limit(100);
  if (error) throw new Error(error.message);
  return data;
}
