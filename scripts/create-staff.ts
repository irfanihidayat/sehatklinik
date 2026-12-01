/**
 * Membuat akun staf (ADMIN / RECEPTIONIST / DOCTOR) secara aman memakai service role.
 * Role disimpan di app_metadata (tidak bisa diubah pengguna) lalu dipetakan oleh trigger handle_new_user.
 *
 *   npm run create-staff -- <email> <ADMIN|RECEPTIONIST|DOCTOR> "<Nama Lengkap>"
 *
 * Kata sandi sementara dicetak sekali di terminal; minta pengguna menggantinya lewat "Lupa kata sandi".
 */
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const [email, role, fullName] = process.argv.slice(2);
const ROLES = ["ADMIN", "RECEPTIONIST", "DOCTOR"];
if (!email || !ROLES.includes(role ?? "") || !fullName) {
  console.error('Pemakaian: npm run create-staff -- <email> <ADMIN|RECEPTIONIST|DOCTOR> "<Nama Lengkap>"');
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum diisi di .env.local");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const password = randomBytes(12).toString("base64url");

const { data, error } = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  app_metadata: { app_role: role },
  user_metadata: { full_name: fullName },
});
if (error) {
  console.error(`Gagal membuat user: ${error.message}`);
  process.exit(1);
}
console.log(`Akun ${role} dibuat: ${email} (id ${data.user.id})`);
console.log(`Kata sandi sementara: ${password}`);
if (role === "DOCTOR") console.log("Catatan: hubungkan ke data dokter dengan mengisi doctors.profile_id = id di atas.");
