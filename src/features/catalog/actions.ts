"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { writeAudit } from "@/server/audit";
import { removeImage, uploadImage } from "@/server/media-upload";
import { TAGS } from "@/features/public/cache-tags";
import type { FormState } from "@/features/auth/form-state";
import { doctorSchema, idSchema, serviceSchema } from "./schemas";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const failed = (message = "Gagal menyimpan. Coba lagi."): FormState => ({ status: "error", message });
const invalid = (error: z.ZodError, values: Record<string, string>): FormState => ({
  status: "error",
  message: "Periksa kembali isian Anda.",
  fieldErrors: z.flattenError(error).fieldErrors as FormState["fieldErrors"],
  values,
});

function invalidateCatalog() {
  updateTag(TAGS.services);
  updateTag(TAGS.doctors);
}

/** Ganti seluruh relasi dokter↔layanan untuk satu sisi relasi. */
async function replaceAssignments(
  supabase: Awaited<ReturnType<typeof createClient>>,
  side: "doctor_id" | "service_id",
  id: string,
  otherIds: string[],
): Promise<boolean> {
  const other = side === "doctor_id" ? "service_id" : "doctor_id";
  const { data: current, error } = await supabase.from("doctor_services").select("doctor_id, service_id").eq(side, id);
  if (error) return false;
  const have = new Set(current.map((r) => r[other]));
  const want = new Set(otherIds);
  const toRemove = [...have].filter((x) => !want.has(x));
  const toAdd = [...want].filter((x) => !have.has(x));
  if (toRemove.length) {
    const r = await supabase.from("doctor_services").delete().eq(side, id).in(other, toRemove);
    if (r.error) return false;
  }
  if (toAdd.length) {
    const rows = toAdd.map((x) => (side === "doctor_id" ? { doctor_id: id, service_id: x } : { doctor_id: x, service_id: id }));
    const r = await supabase.from("doctor_services").insert(rows);
    if (r.error) return false;
  }
  return true;
}

function idList(fd: FormData, key: string): string[] | null {
  const ids = fd.getAll(key).map(String);
  return ids.every((x) => idSchema.safeParse(x).success) ? ids : null;
}

// ---------------------------------------------------------------------------
// Layanan
// ---------------------------------------------------------------------------
export async function saveService(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = str(fd, "id");
  const values = {
    name: str(fd, "name"),
    slug: str(fd, "slug"),
    description: str(fd, "description"),
    nameEn: str(fd, "nameEn"),
    descriptionEn: str(fd, "descriptionEn"),
    durationMinutes: str(fd, "durationMinutes"),
    price: str(fd, "price"),
    sortOrder: str(fd, "sortOrder"),
  };
  const parsed = serviceSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  if (id && !idSchema.safeParse(id).success) return failed("Layanan tidak ditemukan.");
  const doctorIds = idList(fd, "doctorIds");
  if (!doctorIds) return failed("Pilihan dokter tidak valid.");

  const v = parsed.data;
  const row = {
    name: v.name,
    slug: v.slug,
    description: v.description,
    name_en: v.nameEn,
    description_en: v.descriptionEn,
    duration_minutes: v.durationMinutes,
    price: v.price,
    sort_order: v.sortOrder,
  };
  const supabase = await createClient();
  const before = id ? (await supabase.from("services").select("*").eq("id", id).maybeSingle()).data : null;
  if (id && !before) return failed("Layanan tidak ditemukan.");

  const result = id
    ? await supabase.from("services").update(row).eq("id", id).select("id").single()
    : await supabase.from("services").insert(row).select("id").single();
  if (result.error) {
    if (result.error.code === "23505") return { status: "error", fieldErrors: { slug: ["Slug sudah dipakai layanan lain."] }, values };
    return failed();
  }
  if (!(await replaceAssignments(supabase, "service_id", result.data.id, doctorIds))) {
    return failed("Layanan tersimpan, tetapi penugasan dokter gagal disimpan. Coba simpan ulang.");
  }

  await writeAudit({
    actorId: actor.id,
    action: id ? "service.update" : "service.create",
    entityType: "services",
    entityId: result.data.id,
    before,
    after: { ...row, doctorIds },
  });
  invalidateCatalog();
  if (!id) redirect(`/admin/services/${result.data.id}`);
  return { status: "success", message: "Layanan disimpan." };
}

export async function setServiceActive(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = idSchema.safeParse(str(fd, "id"));
  if (!id.success) return failed("Permintaan tidak valid.");
  const isActive = str(fd, "isActive") === "true";
  const supabase = await createClient();
  const { error } = await supabase.from("services").update({ is_active: isActive }).eq("id", id.data);
  if (error) return failed();
  await writeAudit({ actorId: actor.id, action: isActive ? "service.activate" : "service.deactivate", entityType: "services", entityId: id.data });
  invalidateCatalog();
  return { status: "success", message: isActive ? "Layanan diaktifkan." : "Layanan dinonaktifkan dan tidak lagi tampil di website." };
}

// ---------------------------------------------------------------------------
// Dokter
// ---------------------------------------------------------------------------
export async function saveDoctor(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = str(fd, "id");
  const values = {
    fullName: str(fd, "fullName"),
    specialty: str(fd, "specialty"),
    bio: str(fd, "bio"),
    specialtyEn: str(fd, "specialtyEn"),
    bioEn: str(fd, "bioEn"),
    licenseNumber: str(fd, "licenseNumber"),
    profileId: str(fd, "profileId"),
  };
  const parsed = doctorSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error, values);
  if (id && !idSchema.safeParse(id).success) return failed("Dokter tidak ditemukan.");
  const serviceIds = idList(fd, "serviceIds");
  if (!serviceIds) return failed("Pilihan layanan tidak valid.");
  const v = parsed.data;

  const supabase = await createClient();
  const before = id ? (await supabase.from("doctors").select("*").eq("id", id).maybeSingle()).data : null;
  if (id && !before) return failed("Dokter tidak ditemukan.");

  if (v.profileId) {
    const { data: account } = await supabase.from("profiles").select("role").eq("id", v.profileId).maybeSingle();
    if (account?.role !== "DOCTOR") return { status: "error", fieldErrors: { profileId: ["Akun harus ber-role DOCTOR."] }, values };
  }

  let photoPath = before?.photo_path ?? null;
  let uploaded: string | null = null;
  const file = fd.get("photo");
  if (file instanceof File && file.size > 0) {
    const r = await uploadImage(file, "doctors");
    if ("error" in r) return { status: "error", fieldErrors: { photo: [r.error] }, values };
    uploaded = photoPath = r.path;
  } else if (fd.get("removePhoto") === "on") {
    photoPath = null;
  }

  const row = { full_name: v.fullName, specialty: v.specialty, bio: v.bio, specialty_en: v.specialtyEn, bio_en: v.bioEn, profile_id: v.profileId, photo_path: photoPath };
  const result = id
    ? await supabase.from("doctors").update(row).eq("id", id).select("id").single()
    : await supabase.from("doctors").insert(row).select("id").single();
  if (result.error) {
    await removeImage(uploaded);
    if (result.error.code === "23505") return { status: "error", fieldErrors: { profileId: ["Akun sudah terhubung ke dokter lain."] }, values };
    return failed();
  }
  const doctorId = result.data.id;

  const lic = await supabase.from("doctor_private").upsert({ doctor_id: doctorId, license_number: v.licenseNumber });
  const assigned = await replaceAssignments(supabase, "doctor_id", doctorId, serviceIds);
  if (before?.photo_path && before.photo_path !== photoPath) await removeImage(before.photo_path);

  await writeAudit({
    actorId: actor.id,
    action: id ? "doctor.update" : "doctor.create",
    entityType: "doctors",
    entityId: doctorId,
    before,
    // Nomor izin tidak dicatat utuh di audit log.
    after: { ...row, serviceIds, licenseNumberChanged: true },
  });
  invalidateCatalog();
  if (lic.error || !assigned) return failed("Data dokter tersimpan, tetapi nomor izin/penugasan layanan gagal disimpan. Coba simpan ulang.");
  if (!id) redirect(`/admin/doctors/${doctorId}`);
  return { status: "success", message: "Data dokter disimpan." };
}

export async function setDoctorActive(_prev: FormState, fd: FormData): Promise<FormState> {
  const actor = await requireRole(["ADMIN"]);
  const id = idSchema.safeParse(str(fd, "id"));
  if (!id.success) return failed("Permintaan tidak valid.");
  const isActive = str(fd, "isActive") === "true";
  const supabase = await createClient();
  const { error } = await supabase.from("doctors").update({ is_active: isActive }).eq("id", id.data);
  if (error) return failed();
  await writeAudit({ actorId: actor.id, action: isActive ? "doctor.activate" : "doctor.deactivate", entityType: "doctors", entityId: id.data });
  invalidateCatalog();
  return {
    status: "success",
    message: isActive ? "Dokter diaktifkan." : "Dokter dinonaktifkan: tidak tampil di website dan tidak dapat dibooking.",
  };
}
