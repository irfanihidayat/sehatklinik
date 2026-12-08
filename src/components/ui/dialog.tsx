"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Button } from "./button";
import { useI18n } from "@/i18n/client";

/** Dialog berbasis elemen native <dialog>: fokus trap & Escape ditangani browser. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="dialog-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-[var(--radius-card)] border border-border bg-surface p-0 text-foreground shadow-xl"
    >
      <div className="flex items-start justify-between gap-4 p-5 pb-0">
        <div className="space-y-1">
          <h2 id="dialog-title" className="text-lg font-semibold">{title}</h2>
          {description ? <p className="text-sm text-muted">{description}</p> : null}
        </div>
        <Button variant="ghost" size="icon" aria-label="Tutup" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      {children ? <div className="p-5">{children}</div> : null}
      {footer ? <div className="flex justify-end gap-2 border-t border-border p-4">{footer}</div> : null}
    </dialog>
  );
}

/** Konfirmasi untuk aksi destruktif (UI_UX_SPEC §4). */
export function ConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title,
  description,
  confirmLabel = "Ya, lanjutkan",
  pending = false,
  destructive = true,
}: {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  pending?: boolean;
  destructive?: boolean;
}) {
  const { t } = useI18n();
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="outline" onClick={onCancel} disabled={pending}>{t.common.cancel}</Button>
          <Button variant={destructive ? "danger" : "primary"} onClick={onConfirm} disabled={pending}>
            {pending ? t.common.processing : confirmLabel}
          </Button>
        </>
      }
    />
  );
}
