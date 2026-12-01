"use client";

import { useActionState, useRef, useState } from "react";
import { deletePage, setPageStatus } from "@/features/cms/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormMessage } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";

export function PageStatusActions({ id, status, isSystem, title }: {
  id: string;
  status: "DRAFT" | "PUBLISHED";
  isSystem: boolean;
  title: string;
}) {
  const [statusState, statusAction] = useActionState(setPageStatus, initialFormState);
  const [deleteState, deleteAction, deleting] = useActionState(deletePage, initialFormState);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const deleteForm = useRef<HTMLFormElement>(null);
  const published = status === "PUBLISHED";

  return (
    <div className="space-y-3">
      <FormMessage state={statusState} />
      <FormMessage state={deleteState} />
      <div className="flex flex-wrap gap-2">
        <form action={statusAction}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value={published ? "DRAFT" : "PUBLISHED"} />
          <SubmitButton variant={published ? "outline" : "primary"} pendingText="Memproses…">
            {published ? "Kembalikan ke draf" : "Publikasikan"}
          </SubmitButton>
        </form>
        {!isSystem ? (
          <>
            <form ref={deleteForm} action={deleteAction}>
              <input type="hidden" name="id" value={id} />
            </form>
            <Button variant="danger" onClick={() => setConfirmOpen(true)} disabled={deleting}>Hapus</Button>
            <ConfirmDialog
              open={confirmOpen}
              title="Hapus halaman?"
              description={`Halaman "${title}" akan dihapus permanen dan tidak lagi dapat diakses publik.`}
              confirmLabel="Hapus"
              pending={deleting}
              onCancel={() => setConfirmOpen(false)}
              onConfirm={() => {
                setConfirmOpen(false);
                deleteForm.current?.requestSubmit();
              }}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
