"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAudit } from "@/server/audit";
import { patientProfileSchema } from "@/features/bookings/schemas";
import type { FormState } from "@/features/auth/form-state";

const schema = patientProfileSchema.extend({
  email: z.union([z.literal(""), z.email("Format email tidak valid.").max(254)]).transform((v) => v || null),
});

/** Staf mendaftarkan pasien walk-in atau memperbarui data operasional pasien (tanpa data medis). */
export async function savePatient(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN", "RECEPTIONIST"]);
  const id = String(fd.get("id") ?? "");
  const values = Object.fromEntries(["fullName", "phone", "email", "dateOfBirth", "gender"].map((k) => [k, String(fd.get(k) ?? "")]));
  const parsed = schema.safeParse(values);
  if (!parsed.success) {
    return { status: "error", message: "Periksa kembali isian Anda.", fieldErrors: z.flattenError(parsed.error).fieldErrors as FormState["fieldErrors"], values };
  }
  if (id && !z.uuid().safeParse(id).success) return { status: "error", message: "Pasien tidak ditemukan." };
  const v = parsed.data;
  const row = { full_name: v.fullName, phone: v.phone, email: v.email, date_of_birth: v.dateOfBirth, gender: v.gender };

  const supabase = await createClient();
  const before = id ? (await supabase.from("patients").select("full_name, phone, email, date_of_birth, gender").eq("id", id).maybeSingle()).data : null;
  if (id && !before) return { status: "error", message: "Pasien tidak ditemukan." };
  const result = id
    ? await supabase.from("patients").update(row).eq("id", id).select("id").single()
    : await supabase.from("patients").insert(row).select("id").single();
  if (result.error) return { status: "error", message: "Gagal menyimpan data pasien.", values };

  await writeAudit({ actorId: actor.id, action: id ? "patient.update" : "patient.create", entityType: "patients", entityId: result.data.id, before, after: row });
  if (!id) redirect(`/admin/patients/${result.data.id}`);
  refresh();
  return { status: "success", message: "Data pasien disimpan." };
}
