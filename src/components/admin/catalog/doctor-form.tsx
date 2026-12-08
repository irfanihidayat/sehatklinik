"use client";

import { compressFileInput } from "@/lib/compress-image";
import { useActionState } from "react";
import { saveDoctor } from "@/features/catalog/actions";
import { initialFormState } from "@/features/auth/form-state";
import { CheckboxGroup, FormMessage, SelectField, TextAreaField, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { DoctorAvatar } from "@/components/public/doctor-avatar";
import { Card, CardContent } from "@/components/ui/card";
import { FormField, Input } from "@/components/ui/form";

type Doctor = {
  id: string;
  full_name: string;
  specialty: string;
  bio: string | null;
  specialty_en?: string | null;
  bio_en?: string | null;
  photo_path: string | null;
  profile_id: string | null;
  licenseNumber: string | null;
  serviceIds: string[];
};

export function DoctorForm({ doctor, services, accounts }: {
  doctor?: Doctor;
  services: { id: string; name: string; is_active: boolean; duration_minutes: number }[];
  accounts: { id: string; full_name: string }[];
}) {
  const [state, action] = useActionState(saveDoctor, initialFormState);
  const photoError = state.fieldErrors?.photo?.[0];
  return (
    <form action={action} className="space-y-6">
      <FormMessage state={state} />
      {doctor ? <input type="hidden" name="id" value={doctor.id} /> : null}
      <Card>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <TextField name="fullName" label="Nama lengkap & gelar" state={state} defaultValue={doctor?.full_name} required maxLength={120} />
          <TextField name="specialty" label="Spesialisasi" state={state} defaultValue={doctor?.specialty} required maxLength={120} />
          <div className="md:col-span-2">
            <TextAreaField name="bio" label="Profil singkat" state={state} defaultValue={doctor?.bio ?? ""} maxLength={4000} hint="Tampil di website. Cantumkan hanya informasi yang telah disetujui klinik." />
          </div>
          <TextField name="licenseNumber" label="Nomor izin praktik (SIP)" state={state} defaultValue={doctor?.licenseNumber ?? ""} maxLength={64} hint="Tidak ditampilkan di website; hanya terlihat oleh staf." />
          <SelectField name="profileId" label="Akun login dokter" state={state} defaultValue={doctor?.profile_id ?? ""} hint="Akun ber-role DOCTOR. Dokter hanya melihat appointment miliknya.">
            <option value="">— Tidak terhubung —</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.full_name || a.id}</option>)}
          </SelectField>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <p className="md:col-span-2 text-sm font-semibold">Versi English <span className="font-normal text-muted">(opsional — kosong = tampil teks Bahasa Indonesia di website /en)</span></p>
          <TextField name="specialtyEn" label="Specialty (English)" state={state} defaultValue={doctor?.specialty_en ?? ""} maxLength={120} />
          <div className="md:col-span-2">
            <TextAreaField name="bioEn" label="Short profile (English)" state={state} defaultValue={doctor?.bio_en ?? ""} maxLength={4000} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-4 md:grid-cols-[160px_1fr]">
          <DoctorAvatar name={doctor?.full_name ?? "Dokter"} photoPath={doctor?.photo_path ?? null} className="aspect-square w-40" />
          <div className="space-y-3">
            <FormField id="photo" label="Foto" error={photoError} hint="JPG, PNG, WebP, atau AVIF. Maksimal 10 MB. Otomatis dikompres ke WebP.">
              <Input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={compressFileInput} className="py-1.5" aria-invalid={photoError ? true : undefined} aria-describedby={photoError ? "photo-error" : "photo-hint"} />
            </FormField>
            {doctor?.photo_path ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="removePhoto" className="h-4 w-4 accent-[var(--primary)]" /> Hapus foto saat ini
              </label>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <CheckboxGroup
            name="serviceIds"
            legend="Layanan yang ditangani"
            emptyText="Belum ada layanan. Tambahkan layanan terlebih dahulu."
            options={services.map((s) => ({ value: s.id, label: s.name, note: s.is_active ? `${s.duration_minutes} mnt` : "nonaktif" }))}
            defaultChecked={doctor?.serviceIds ?? []}
          />
        </CardContent>
      </Card>
      <div className="flex justify-end"><SubmitButton>{doctor ? "Simpan perubahan" : "Tambah dokter"}</SubmitButton></div>
    </form>
  );
}
