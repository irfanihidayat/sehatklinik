"use client";

import { useActionState, useState, useTransition } from "react";
import { checkProviderStatus, sendTestMessage } from "@/features/notifications/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormMessage, SelectField, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function ProviderPanel({ provider, simulated, templates }: {
  provider: string;
  simulated: boolean;
  templates: { key: string; name: string }[];
}) {
  const [state, action] = useActionState(sendTestMessage, initialFormState);
  const [status, setStatus] = useState<{ ok: boolean; detail: string } | null>(null);
  const [checking, start] = useTransition();
  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold">Provider: {simulated ? "Mode simulasi" : provider}</p>
            <p className="text-sm text-muted">
              {simulated
                ? "WHATSAPP_API_TOKEN belum diisi. Pesan tidak dikirim ke pasien dan tercatat sebagai “Simulasi”."
                : "Token tersimpan di server (tidak pernah ditampilkan). Respons sukses berarti pesan diterima antrean provider."}
            </p>
          </div>
          <Button variant="outline" size="sm" disabled={checking} onClick={() => start(async () => setStatus(await checkProviderStatus()))}>
            {checking ? "Memeriksa…" : "Tes koneksi"}
          </Button>
        </div>
        {status ? <Alert tone={status.ok ? "success" : "warning"}>{status.detail}</Alert> : null}

        <form action={action} className="space-y-3 border-t border-border pt-4">
          <p className="text-sm font-semibold">Kirim pesan uji</p>
          <FormMessage state={state} />
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <TextField name="phone" label="Nomor WhatsApp tujuan" type="tel" state={state} required placeholder="0812…" />
            <SelectField name="templateKey" label="Template" state={state} defaultValue={templates[0]?.key}>
              {templates.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
            </SelectField>
            <SubmitButton variant="secondary">Kirim uji</SubmitButton>
          </div>
          <p className="text-xs text-muted">Memakai data contoh dan diawali “[UJI]”. Maksimal 5 pesan uji per 10 menit.</p>
        </form>
      </CardContent>
    </Card>
  );
}
