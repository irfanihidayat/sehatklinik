"use client";

import { useActionState, useRef, useState } from "react";
import { deleteFaq, saveFaq } from "@/features/cms/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormMessage, TextAreaField, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";

type Faq = { id: string; question: string; answer: string; question_en?: string | null; answer_en?: string | null; sort_order: number; is_published: boolean };

function FaqForm({ faq, onDone }: { faq?: Faq; onDone?: () => void }) {
  const [state, action] = useActionState(async (prev: typeof initialFormState, fd: FormData) => {
    const result = await saveFaq(prev, fd);
    if (result.status === "success") onDone?.();
    return result;
  }, initialFormState);
  const p = faq?.id ?? "new";
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      {faq ? <input type="hidden" name="id" value={faq.id} /> : null}
      <TextField id={`q-${p}`} name="question" label="Pertanyaan" state={state} defaultValue={faq?.question} required maxLength={300} />
      <TextAreaField id={`a-${p}`} name="answer" label="Jawaban" state={state} defaultValue={faq?.answer} required maxLength={4000} />
      <details className="rounded-xl border border-border p-3" open={Boolean(faq?.question_en)}>
        <summary className="cursor-pointer text-sm font-semibold">Versi English <span className="font-normal text-muted">(opsional)</span></summary>
        <div className="mt-3 space-y-3">
          <TextField id={`qe-${p}`} name="questionEn" label="Question (English)" state={state} defaultValue={faq?.question_en ?? ""} maxLength={300} />
          <TextAreaField id={`ae-${p}`} name="answerEn" label="Answer (English)" state={state} defaultValue={faq?.answer_en ?? ""} maxLength={4000} />
        </div>
      </details>
      <div className="flex flex-wrap items-end gap-4">
        <TextField id={`o-${p}`} name="sortOrder" label="Urutan" type="number" min={0} max={9999} state={state} defaultValue={String(faq?.sort_order ?? 0)} className="w-28" />
        <label className="flex h-10 items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="isPublished" defaultChecked={faq?.is_published ?? false} className="h-4 w-4 accent-[var(--primary)]" />
          Tampilkan di website
        </label>
        <SubmitButton className="ml-auto">{faq ? "Simpan" : "Tambah FAQ"}</SubmitButton>
      </div>
    </form>
  );
}

function FaqItem({ faq }: { faq: Faq }) {
  const [editing, setEditing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [delState, delAction, deleting] = useActionState(deleteFaq, initialFormState);
  const delForm = useRef<HTMLFormElement>(null);

  return (
    <Card>
      <CardContent className="space-y-3">
        <FormMessage state={delState} />
        {editing ? (
          <>
            <FaqForm faq={faq} onDone={() => setEditing(false)} />
            <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>Batal</Button>
          </>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge tone={faq.is_published ? "success" : "neutral"}>{faq.is_published ? "Tampil" : "Draf"}</Badge>
                <span className="text-xs text-muted">Urutan {faq.sort_order}</span>
              </div>
              <p className="font-semibold">{faq.question}</p>
              <p className="line-clamp-2 whitespace-pre-line text-sm text-muted">{faq.answer}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}>Ubah</Button>
              <Button variant="danger" size="sm" disabled={deleting} onClick={() => setConfirmOpen(true)}>Hapus</Button>
            </div>
          </div>
        )}
        <form ref={delForm} action={delAction}><input type="hidden" name="id" value={faq.id} /></form>
        <ConfirmDialog
          open={confirmOpen}
          title="Hapus FAQ?"
          description={`"${faq.question}" akan dihapus permanen.`}
          confirmLabel="Hapus"
          pending={deleting}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => { setConfirmOpen(false); delForm.current?.requestSubmit(); }}
        />
      </CardContent>
    </Card>
  );
}

export function FaqManager({ faqs }: { faqs: Faq[] }) {
  const [formKey, setFormKey] = useState(0);
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4">
          <p className="font-semibold">Tambah FAQ</p>
          {/* key direset setelah sukses agar form kosong kembali */}
          <FaqForm key={formKey} onDone={() => setFormKey((k) => k + 1)} />
        </CardContent>
      </Card>
      <div className="space-y-3">
        {faqs.map((f) => <FaqItem key={`${f.id}-${f.question}-${f.answer}-${f.question_en}-${f.answer_en}-${f.sort_order}-${f.is_published}`} faq={f} />)}
      </div>
    </div>
  );
}
