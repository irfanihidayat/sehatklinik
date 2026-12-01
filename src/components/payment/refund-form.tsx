"use client";

import { useActionState } from "react";
import { recordManualRefund } from "@/features/payments/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormMessage, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { formatRupiah } from "@/lib/format";

/** Pencatatan refund MANUAL (transfer balik di luar sistem). Bukan refund otomatis gateway. */
export function RefundForm({ paymentId, remaining }: { paymentId: string; remaining: number }) {
  const [state, action] = useActionState(recordManualRefund, initialFormState);
  return (
    <form action={action} className="space-y-3 rounded-xl border border-dashed border-border p-4">
      <p className="text-sm font-semibold">Catat refund manual</p>
      <p className="text-xs text-muted">
        Gunakan setelah dana benar-benar dikembalikan di luar sistem (mis. transfer bank). Sisa yang dapat direfund: {formatRupiah(remaining)}.
      </p>
      <FormMessage state={state} />
      <input type="hidden" name="paymentId" value={paymentId} />
      <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
        <TextField name="amount" label="Nominal (Rp)" type="number" min={1} max={remaining} step={1} state={state} defaultValue={String(remaining)} required />
        <TextField name="note" label="Keterangan (bukti/referensi)" state={state} required minLength={5} maxLength={300} />
      </div>
      <SubmitButton variant="outline" size="sm">Catat refund</SubmitButton>
    </form>
  );
}
