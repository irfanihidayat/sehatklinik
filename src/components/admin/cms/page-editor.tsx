"use client";

import { useActionState, useState } from "react";
import { savePage } from "@/features/cms/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormMessage, TextAreaField, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { ContentBlocks } from "@/components/public/content-blocks";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type PageData = {
  id: string;
  title: string;
  slug: string;
  source: string;
  metaTitle: string;
  metaDescription: string;
  isSystem: boolean;
  titleEn?: string;
  sourceEn?: string;
  metaTitleEn?: string;
  metaDescriptionEn?: string;
};

const HELP = "Format: baris kosong = paragraf baru, \"## \" = judul, \"### \" = subjudul, \"- \" = daftar. HTML tidak didukung.";

export function PageEditor({ page }: { page?: PageData }) {
  const [state, action] = useActionState(savePage, initialFormState);
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [source, setSource] = useState(state.values?.source ?? page?.source ?? "");
  const [title, setTitle] = useState(state.values?.title ?? page?.title ?? "");

  return (
    <form action={action} className="space-y-6">
      <FormMessage state={state} />
      {page ? <input type="hidden" name="id" value={page.id} /> : null}

      <Card>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <TextField name="title" label="Judul" state={state} value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} />
          <TextField
            name="slug"
            label="Slug (alamat)"
            state={state}
            defaultValue={page?.slug}
            readOnly={page?.isSystem}
            hint={page?.isSystem ? "Slug halaman sistem tidak dapat diubah." : "Contoh: jam-besuk → /halaman/jam-besuk"}
            required
            maxLength={80}
          />
        </CardContent>
      </Card>

      <Card>
        <div role="tablist" aria-label="Mode editor" className="flex gap-1 border-b border-border px-3 pt-3">
          {(["edit", "preview"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn(
                "rounded-t-lg px-4 py-2 text-sm font-medium",
                tab === t ? "border-b-2 border-primary text-primary-deep" : "text-muted hover:text-foreground",
              )}
            >
              {t === "edit" ? "Tulis" : "Pratinjau"}
            </button>
          ))}
        </div>
        <CardContent>
          {/* Textarea tetap ter-mount agar nilainya ikut terkirim saat mode pratinjau. */}
          <div hidden={tab !== "edit"}>
            <TextAreaField
              name="source"
              label="Konten"
              state={state}
              hint={HELP}
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="min-h-80 font-mono text-sm"
            />
          </div>
          {tab === "preview" ? (
            <div className="min-h-80 rounded-xl border border-dashed border-border p-6">
              <h1 className="mb-4 text-2xl font-bold">{title || "Tanpa judul"}</h1>
              {source.trim() ? <ContentBlocks source={source} /> : <p className="text-sm text-muted">Konten masih kosong.</p>}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-4">
          <p className="font-semibold">SEO</p>
          <TextField name="metaTitle" label="Meta title" state={state} defaultValue={page?.metaTitle} maxLength={70} hint="Maksimal 70 karakter. Kosongkan untuk memakai judul halaman." />
          <TextAreaField name="metaDescription" label="Meta description" state={state} defaultValue={page?.metaDescription} maxLength={170} hint="Maksimal 170 karakter." />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-4">
          <p className="font-semibold">Versi English <span className="font-normal text-muted">(opsional — kosong = halaman /en menampilkan teks Bahasa Indonesia)</span></p>
          <TextField name="titleEn" label="Title (English)" state={state} defaultValue={page?.titleEn} maxLength={200} />
          <TextAreaField name="sourceEn" label="Content (English)" state={state} defaultValue={page?.sourceEn} rows={14} hint={HELP} />
          <TextField name="metaTitleEn" label="Meta title (English)" state={state} defaultValue={page?.metaTitleEn} maxLength={70} />
          <TextAreaField name="metaDescriptionEn" label="Meta description (English)" state={state} defaultValue={page?.metaDescriptionEn} maxLength={170} />
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <SubmitButton>{page ? "Simpan perubahan" : "Buat halaman"}</SubmitButton>
      </div>
    </form>
  );
}
