"use client";

import { useActionState } from "react";
import Image from "next/image";
import { saveHomeSettings } from "@/features/cms/actions";
import { initialFormState } from "@/features/auth/form-state";
import type { Hero, Highlights } from "@/features/cms/settings";
import { FormMessage, TextAreaField, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Card, CardContent } from "@/components/ui/card";
import { FormField, Input } from "@/components/ui/form";

export function HomeSettingsForm({ hero, highlights, heroImageUrl }: {
  hero: Hero;
  highlights: Highlights;
  heroImageUrl: string | null;
}) {
  const [state, action] = useActionState(saveHomeSettings, initialFormState);
  const imageError = state.fieldErrors?.image?.[0];
  return (
    <form action={action} className="space-y-6">
      <FormMessage state={state} />
      <Card>
        <CardContent className="grid gap-4">
          <p className="font-semibold">Hero</p>
          <TextField name="title" label="Judul utama" state={state} defaultValue={hero.title} required maxLength={120} />
          <TextAreaField name="subtitle" label="Subjudul" state={state} defaultValue={hero.subtitle} maxLength={300} />
          <div className="grid gap-4 md:grid-cols-[200px_1fr]">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-mint">
              {heroImageUrl ? (
                <Image src={heroImageUrl} alt={hero.imageAlt} fill sizes="200px" className="object-cover" />
              ) : (
                <p className="flex h-full items-center justify-center p-2 text-center text-xs text-muted">Belum ada gambar</p>
              )}
            </div>
            <div className="space-y-4">
              <FormField id="image" label="Ganti gambar" error={imageError} hint="JPG, PNG, atau WebP. Maksimal 2 MB.">
                <Input
                  id="image"
                  name="image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-invalid={imageError ? true : undefined}
                  aria-describedby={imageError ? "image-error" : "image-hint"}
                  className="py-1.5"
                />
              </FormField>
              <TextField name="imageAlt" label="Teks alternatif gambar" state={state} defaultValue={hero.imageAlt} maxLength={200} hint="Deskripsi singkat isi gambar untuk aksesibilitas." />
              {heroImageUrl ? (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="removeImage" className="h-4 w-4 accent-[var(--primary)]" /> Hapus gambar saat ini
                </label>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-4">
          <div>
            <p className="font-semibold">Keunggulan klinik</p>
            <p className="text-sm text-muted">Maksimal 6. Baris kosong diabaikan. Bagian ini disembunyikan bila kosong.</p>
          </div>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="grid gap-3 md:grid-cols-[1fr_2fr]">
              <TextField name={`hl${i}Title`} label={`Judul ${i + 1}`} state={state} defaultValue={highlights.items[i]?.title} maxLength={80} />
              <TextField name={`hl${i}Text`} label={`Deskripsi ${i + 1}`} state={state} defaultValue={highlights.items[i]?.text} maxLength={240} />
            </div>
          ))}
        </CardContent>
      </Card>
      <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
    </form>
  );
}
