"use client";

import { useActionState, useRef, useState } from "react";
import { initialFormState, type FormState } from "@/features/auth/form-state";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { FormMessage } from "./fields";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

/**
 * Tombol yang menjalankan server action dengan field tersembunyi.
 * Bila `confirm` diisi, aksi baru dijalankan setelah dikonfirmasi (UI_UX_SPEC §4).
 */
export function ActionButton({ action, fields, children, confirm, variant = "outline", size = "sm", showSuccess = false, done = false }: {
  action: Action;
  fields: Record<string, string>;
  children: React.ReactNode;
  confirm?: { title: string; description?: string; confirmLabel?: string; destructive?: boolean };
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  /** Tampilkan juga pesan sukses (mis. peringatan dampak nonaktifkan). */
  showSuccess?: boolean;
  /**
   * Aksi sudah tidak relevan (mis. sudah lunas setelah refresh): tombol disembunyikan tetapi komponen
   * tetap terpasang agar pesan hasil aksi tidak hilang.
   */
  done?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const [open, setOpen] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  return (
    <div className="space-y-2">
      <form ref={form} action={formAction} className="inline" hidden={done}>
        {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <Button
          type={confirm ? "button" : "submit"}
          variant={variant}
          size={size}
          disabled={pending}
          aria-busy={pending}
          onClick={confirm ? () => setOpen(true) : undefined}
        >
          {pending ? "Memproses…" : children}
        </Button>
      </form>
      {state.status === "error" || showSuccess ? <FormMessage state={state} /> : null}
      {confirm ? (
        <ConfirmDialog
          open={open}
          title={confirm.title}
          description={confirm.description}
          confirmLabel={confirm.confirmLabel}
          destructive={confirm.destructive ?? true}
          pending={pending}
          onCancel={() => setOpen(false)}
          onConfirm={() => {
            setOpen(false);
            form.current?.requestSubmit();
          }}
        />
      ) : null}
    </div>
  );
}

