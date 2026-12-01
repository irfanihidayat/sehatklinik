"use server";

import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { writeAudit } from "@/server/audit";
import type { FormState } from "@/features/auth/form-state";

const ROLES = ["ADMIN", "RECEPTIONIST", "DOCTOR", "PATIENT"] as const;
const fail = (message: string): FormState => ({ status: "error", message });

async function activeAdminCount(db: ReturnType<typeof createAdminClient>) {
  const { count } = await db.from("profiles").select("id", { count: "exact", head: true }).eq("role", "ADMIN").eq("is_active", true);
  return count ?? 0;
}

/** Buat akun staf. Kata sandi sementara ditampilkan SEKALI; pengguna wajib menggantinya lewat "Lupa kata sandi". */
export async function createStaffUser(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const values = { email: String(fd.get("email") ?? ""), fullName: String(fd.get("fullName") ?? ""), role: String(fd.get("role") ?? "") };
  const parsed = z.object({
    email: z.email("Format email tidak valid.").max(254).transform((v) => v.toLowerCase()),
    fullName: z.string().trim().min(2, "Nama minimal 2 karakter.").max(120),
    role: z.enum(["ADMIN", "RECEPTIONIST", "DOCTOR"], { message: "Pilih role staf." }),
  }).safeParse(values);
  if (!parsed.success) return { status: "error", message: "Periksa kembali isian Anda.", fieldErrors: z.flattenError(parsed.error).fieldErrors as FormState["fieldErrors"], values };

  const password = randomBytes(12).toString("base64url");
  const db = createAdminClient();
  const { data, error } = await db.auth.admin.createUser({
    email: parsed.data.email,
    password,
    email_confirm: true,
    app_metadata: { app_role: parsed.data.role },
    user_metadata: { full_name: parsed.data.fullName },
  });
  if (error) {
    return fail(/already|exists|registered/i.test(error.message) ? "Email sudah terdaftar." : "Gagal membuat akun.");
  }
  await writeAudit({ actorId: actor.id, action: "user.create", entityType: "profiles", entityId: data.user.id, after: { email: parsed.data.email, role: parsed.data.role } });
  refresh();
  return {
    status: "success",
    message: `Akun ${parsed.data.role} dibuat untuk ${parsed.data.email}. Kata sandi sementara (tampil sekali, sampaikan secara aman): ${password}`,
  };
}

export async function changeUserRole(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = z.uuid().safeParse(fd.get("userId"));
  const role = z.enum(ROLES).safeParse(fd.get("role"));
  if (!id.success || !role.success) return fail("Permintaan tidak valid.");
  if (id.data === actor.id) return fail("Anda tidak dapat mengubah role akun Anda sendiri.");

  const db = createAdminClient();
  const { data: current } = await db.from("profiles").select("role, is_active").eq("id", id.data).maybeSingle();
  if (!current) return fail("Pengguna tidak ditemukan.");
  if (current.role === role.data) return { status: "success", message: "Tidak ada perubahan." };
  if (current.role === "ADMIN" && current.is_active && (await activeAdminCount(db)) <= 1) return fail("Tidak dapat mengubah admin aktif terakhir.");

  // Role hanya bersumber dari app_metadata (trigger menyinkronkan ke profiles).
  const { error } = await db.auth.admin.updateUserById(id.data, { app_metadata: { app_role: role.data } });
  if (error) return fail("Gagal mengubah role.");
  await writeAudit({ actorId: actor.id, action: "user.role_change", entityType: "profiles", entityId: id.data, before: { role: current.role }, after: { role: role.data } });
  refresh();
  return {
    status: "success",
    message: role.data === "DOCTOR" ? "Role diubah. Hubungkan akun ini ke data dokter di menu Dokter." : "Role diubah.",
  };
}

export async function setUserActive(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = z.uuid().safeParse(fd.get("userId"));
  const active = fd.get("active") === "true";
  if (!id.success) return fail("Permintaan tidak valid.");
  if (id.data === actor.id) return fail("Anda tidak dapat menonaktifkan akun Anda sendiri.");

  const db = createAdminClient();
  const { data: current } = await db.from("profiles").select("role, is_active").eq("id", id.data).maybeSingle();
  if (!current) return fail("Pengguna tidak ditemukan.");
  if (!active && current.role === "ADMIN" && current.is_active && (await activeAdminCount(db)) <= 1) {
    return fail("Tidak dapat menonaktifkan admin aktif terakhir.");
  }
  const { error } = await db.from("profiles").update({ is_active: active }).eq("id", id.data);
  if (error) return fail("Gagal mengubah status.");
  // Nonaktif juga diblokir di Auth agar tidak dapat login/refresh sesi.
  await db.auth.admin.updateUserById(id.data, { ban_duration: active ? "none" : "876000h" });
  await writeAudit({ actorId: actor.id, action: active ? "user.activate" : "user.deactivate", entityType: "profiles", entityId: id.data });
  refresh();
  return { status: "success", message: active ? "Akun diaktifkan." : "Akun dinonaktifkan dan tidak dapat masuk." };
}
