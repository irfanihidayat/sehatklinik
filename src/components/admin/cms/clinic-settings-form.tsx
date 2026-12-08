"use client";

import { useActionState } from "react";
import { saveClinicSettings } from "@/features/cms/actions";
import { initialFormState } from "@/features/auth/form-state";
import type { ClinicProfile, Seo } from "@/features/cms/settings";
import { FormMessage, TextAreaField, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Card, CardContent } from "@/components/ui/card";

export function ClinicSettingsForm({ clinic, seo }: { clinic: ClinicProfile; seo: Seo }) {
  const [state, action] = useActionState(saveClinicSettings, initialFormState);
  return (
    <form action={action} className="space-y-6">
      <FormMessage state={state} />
      <Card>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <p className="font-semibold md:col-span-2">Informasi klinik</p>
          <TextField name="name" label="Nama klinik" state={state} defaultValue={clinic.name} required maxLength={80} />
          <TextField name="email" label="Email" type="email" state={state} defaultValue={clinic.email} maxLength={254} />
          <TextField name="phone" label="Telepon" type="tel" state={state} defaultValue={clinic.phone} maxLength={30} />
          <TextField name="whatsapp" label="WhatsApp" type="tel" state={state} defaultValue={clinic.whatsapp} maxLength={30} hint="Ditampilkan sebagai tautan wa.me." />
          <TextAreaField name="address" label="Alamat" state={state} defaultValue={clinic.address} maxLength={300} />
          <TextAreaField name="hours" label="Jam operasional" state={state} defaultValue={clinic.hours} maxLength={500} hint="Contoh: Senin–Jumat 08.00–20.00 WIB" />
        </CardContent>
      </Card>
      <Card>
        <CardContent className="grid gap-4">
          <p className="font-semibold">SEO default</p>
          <TextField name="seoTitle" label="Judul situs" state={state} defaultValue={seo.title} required maxLength={70} />
          <TextAreaField name="seoDescription" label="Deskripsi situs" state={state} defaultValue={seo.description} maxLength={170} />
        </CardContent>
      </Card>
      <Card>
        <CardContent className="grid gap-4">
          <p className="font-semibold">Versi English <span className="font-normal text-muted">(opsional — kosong = website /en menampilkan teks Bahasa Indonesia)</span></p>
          <TextAreaField name="addressEn" label="Address (English)" state={state} defaultValue={clinic.addressEn} maxLength={300} />
          <TextAreaField name="hoursEn" label="Opening hours (English)" state={state} defaultValue={clinic.hoursEn} maxLength={500} hint="Example: Mon–Fri 08:00–20:00 WIB" />
          <TextField name="seoTitleEn" label="Site title (English)" state={state} defaultValue={seo.titleEn} maxLength={70} />
          <TextAreaField name="seoDescriptionEn" label="Site description (English)" state={state} defaultValue={seo.descriptionEn} maxLength={170} />
        </CardContent>
      </Card>
      <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
    </form>
  );
}
