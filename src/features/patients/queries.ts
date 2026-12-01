import "server-only";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const PATIENT_PAGE_SIZE = 25;

export async function listPatients(q: string, page: number) {
  await requireRole(["ADMIN", "RECEPTIONIST"]);
  const supabase = await createClient();
  let query = supabase.from("patients").select("id, patient_code, full_name, phone, email, profile_id, created_at", { count: "exact" });
  const term = q.replace(/[%,()*\\:]/g, " ").trim();
  if (term) {
    if (/^P\d+$/i.test(term)) query = query.ilike("patient_code", `%${term}%`);
    else if (/^[+\d][\d\s-]{5,}$/.test(term)) query = query.ilike("phone", `%${term.replace(/\D/g, "").replace(/^0/, "")}%`);
    else query = query.ilike("full_name", `%${term}%`);
  }
  const from = (page - 1) * PATIENT_PAGE_SIZE;
  const { data, error, count } = await query.order("created_at", { ascending: false }).range(from, from + PATIENT_PAGE_SIZE - 1);
  if (error) throw new Error(error.message);
  return { rows: data, total: count ?? 0 };
}

export async function getPatient(id: string) {
  await requireRole(["ADMIN", "RECEPTIONIST"]);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("patients")
    .select("*, bookings(id, booking_code, status, appointment_start, expires_at, services(name), doctors(full_name))")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return { ...data, bookings: [...data.bookings].sort((a, b) => b.appointment_start.localeCompare(a.appointment_start)) };
}
