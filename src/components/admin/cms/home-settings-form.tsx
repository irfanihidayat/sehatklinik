"use client";

import { useActionState } from "react";
import Image from "next/image";
import { compressFileInput } from "@/lib/compress-image";
import { saveHomeSettings } from "@/features/cms/actions";
import { initialFormState } from "@/features/auth/form-state";
import type { Hero, Highlights } from "@/features/cms/settings";
import { FormMessage, TextAreaField, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Card, CardContent } from "@/components/ui/card";
import { FormField, Input } from "@/components/ui/form";

function HeroImageField({ name, label, previewUrl, alt, aspect, error, removeName }: {
  name: string; label: string; previewUrl: string | null; alt: string; aspect: string; error?: string; removeName: string;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-[200px_1fr]">
      <div className={`relative ${aspect} overflow-hidden rounded-xl border border-border bg-mint`}>
        {previewUrl ? (
          <Image src={previewUrl} alt={alt} fill sizes="200px" className="object-cover" />
        ) : (
          <p className="flex h-full items-center justify-center p-2 text-center text-xs text-muted">Belum ada gambar</p>
        )}
      </div>
      <div className="space-y-4">
        <FormField id={name} label={label} error={error} hint="JPG, PNG, WebP, atau AVIF. Maksimal 10 MB. Otomatis dikompres ke WebP.">
          <Input
            id={name}
            name={name}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={compressFileInput}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${name}-error` : `${name}-hint`}
            className="py-1.5"
          />
        </FormField>
        {previewUrl ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name={removeName} className="h-4 w-4 accent-[var(--primary)]" /> Hapus gambar saat ini
          </label>
        ) : null}
      </div>
    </div>
  );
}

export function HomeSettingsForm({ hero, highlights, heroImageUrl, heroMobileImageUrl }: {
  hero: Hero;
  highlights: Highlights;
  heroImageUrl: string | null;
  heroMobileImageUrl: string | null;
}) {
  const [state, action] = useActionState(saveHomeSettings, initialFormState);
  return (
    <form action={action} className="space-y-6">
      <FormMessage state={state} />
      <Card>
        <CardContent className="grid gap-4">
          <p className="font-semibold">Hero</p>
          <TextField name="title" label="Judul utama" state={state} defaultValue={hero.title} required maxLength={120} />
          <TextField name="titleHighlight" label="Judul baris kedua (warna aksen)" state={state} defaultValue={hero.titleHighlight} maxLength={120} hint="Opsional. Empat keunggulan pertama tampil sebagai ikon di hero." />
          <TextAreaField name="subtitle" label="Subjudul" state={state} defaultValue={hero.subtitle} maxLength={300} />
          <HeroImageField name="image" label="Gambar desktop (lanskap, mis. 16:9)" previewUrl={heroImageUrl} alt={hero.imageAlt}
            aspect="aspect-[16/9]" error={state.fieldErrors?.image?.[0]} removeName="removeImage" />
          <HeroImageField name="mobileImage" label="Gambar mobile (potret, mis. 4:5)" previewUrl={heroMobileImageUrl} alt={hero.imageAlt}
            aspect="aspect-[4/5] max-w-[160px]" error={state.fieldErrors?.mobileImage?.[0]} removeName="removeMobileImage" />
          <TextField name="imageAlt" label="Teks alternatif gambar" state={state} defaultValue={hero.imageAlt} maxLength={200} hint="Deskripsi singkat isi gambar untuk aksesibilitas (dipakai untuk kedua gambar)." />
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

      <Card>
        <CardContent className="grid gap-4">
          <p className="font-semibold">Versi English <span className="font-normal text-muted">(opsional — kosong = website /en menampilkan teks Bahasa Indonesia)</span></p>
          <TextField name="titleEn" label="Main title (English)" state={state} defaultValue={hero.titleEn} maxLength={120} />
          <TextField name="titleHighlightEn" label="Second line (English)" state={state} defaultValue={hero.titleHighlightEn} maxLength={120} />
          <TextAreaField name="subtitleEn" label="Subtitle (English)" state={state} defaultValue={hero.subtitleEn} maxLength={300} />
          <TextField name="imageAltEn" label="Image alt text (English)" state={state} defaultValue={hero.imageAltEn} maxLength={200} />
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="grid gap-3 md:grid-cols-[1fr_2fr]">
              <TextField name={`hl${i}TitleEn`} label={`Highlight ${i + 1} title (English)`} state={state} defaultValue={highlights.items[i]?.titleEn} maxLength={80} />
              <TextField name={`hl${i}TextEn`} label={`Highlight ${i + 1} text (English)`} state={state} defaultValue={highlights.items[i]?.textEn} maxLength={240} />
            </div>
          ))}
        </CardContent>
      </Card>
      <div className="flex justify-end"><SubmitButton>Simpan</SubmitButton></div>
    </form>
  );
}
