"use client";

import { useActionState } from "react";
import { saveService } from "@/features/catalog/actions";
import { initialFormState } from "@/features/auth/form-state";
import { CheckboxGroup, FormMessage, TextAreaField, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Card, CardContent } from "@/components/ui/card";

type Service = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  name_en?: string | null;
  description_en?: string | null;
  duration_minutes: number;
  price: number;
  sort_order: number;
  doctorIds: string[];
};

export function ServiceForm({ service, doctors }: {
  service?: Service;
  doctors: { id: string; full_name: string; is_active: boolean }[];
}) {
  const [state, action] = useActionState(saveService, initialFormState);
  return (
    <form action={action} className="space-y-6">
      <FormMessage state={state} />
      {service ? <input type="hidden" name="id" value={service.id} /> : null}
      <Card>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <TextField name="name" label="Nama layanan" state={state} defaultValue={service?.name} required maxLength={120} />
          <TextField name="slug" label="Slug (alamat)" state={state} defaultValue={service?.slug} required maxLength={80} hint="Contoh: konsultasi-umum → /layanan/konsultasi-umum" />
          <TextField name="durationMinutes" label="Durasi (menit)" type="number" min={5} max={480} state={state} defaultValue={String(service?.duration_minutes ?? 30)} required />
          <TextField name="price" label="Tarif (Rp)" type="number" min={0} step={1} state={state} defaultValue={String(service?.price ?? "")} required hint="Tanpa titik/desimal. Tarif disalin ke booking saat dibuat." />
          <TextField name="sortOrder" label="Urutan tampil" type="number" min={0} max={9999} state={state} defaultValue={String(service?.sort_order ?? 0)} />
          <div className="md:col-span-2">
            <TextAreaField name="description" label="Deskripsi" state={state} defaultValue={service?.description ?? ""} maxLength={4000} />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <p className="md:col-span-2 text-sm font-semibold">Versi English <span className="font-normal text-muted">(opsional — kosong = tampil teks Bahasa Indonesia di website /en)</span></p>
          <TextField name="nameEn" label="Service name (English)" state={state} defaultValue={service?.name_en ?? ""} maxLength={120} />
          <div className="md:col-span-2">
            <TextAreaField name="descriptionEn" label="Description (English)" state={state} defaultValue={service?.description_en ?? ""} maxLength={4000} />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <CheckboxGroup
            name="doctorIds"
            legend="Dokter yang menangani"
            hint="Pasien hanya dapat membooking layanan ini dengan dokter yang dicentang."
            emptyText="Belum ada dokter. Tambahkan dokter terlebih dahulu."
            options={doctors.map((d) => ({ value: d.id, label: d.full_name, note: d.is_active ? undefined : "nonaktif" }))}
            defaultChecked={service?.doctorIds ?? []}
          />
        </CardContent>
      </Card>
      <div className="flex justify-end"><SubmitButton>{service ? "Simpan perubahan" : "Buat layanan"}</SubmitButton></div>
    </form>
  );
}
