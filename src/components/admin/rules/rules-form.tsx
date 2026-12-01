"use client";

import { useActionState, useState } from "react";
import { saveRules } from "@/features/rules/actions";
import { initialFormState, type FormState } from "@/features/auth/form-state";
import { FormMessage } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { FormField, Input, Select } from "@/components/ui/form";

type Field =
  | { key: string; kind: "toggle"; label: string; hint: string }
  | { key: string; kind: "number"; label: string; hint: string; unit: string; min: number; max: number }
  | { key: string; kind: "select"; label: string; hint: string; options: [string, string][] };

function value(state: FormState, current: Record<string, unknown>, key: string) {
  return state.values?.[key] ?? String(current[key] ?? "");
}

export function RulesForm({ group, fields, current, impact }: {
  group: string;
  fields: Field[];
  current: Record<string, unknown>;
  impact?: (draft: Record<string, string>) => string | null;
}) {
  const [state, action] = useActionState(saveRules, initialFormState);
  const [draft, setDraft] = useState<Record<string, string>>(
    Object.fromEntries(fields.map((f) => [f.key, f.kind === "toggle" ? String(current[f.key] === true) : String(current[f.key] ?? "")])),
  );
  const note = impact?.(draft);

  return (
    <form action={action} className="space-y-4" onChange={(e) => {
      const t = e.target as EventTarget as HTMLInputElement;
      if (t.name) setDraft((d) => ({ ...d, [t.name]: t.type === "checkbox" ? String(t.checked) : t.value }));
    }}>
      <input type="hidden" name="group" value={group} />
      <Card>
        <CardContent className="divide-y divide-border">
          {fields.map((f) => {
            const error = state.fieldErrors?.[f.key]?.[0];
            if (f.kind === "toggle") {
              return (
                <label key={f.key} className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
                  <span>
                    <span className="block font-medium">{f.label}</span>
                    <span className="block text-sm text-muted">{f.hint}</span>
                  </span>
                  <input type="checkbox" name={f.key} defaultChecked={current[f.key] === true} className="mt-1 h-5 w-5 accent-[var(--primary)]" />
                </label>
              );
            }
            return (
              <div key={f.key} className="py-4 first:pt-0 last:pb-0">
                <FormField id={f.key} label={f.label} error={error} hint={f.hint}>
                  {f.kind === "number" ? (
                    <div className="flex max-w-xs items-center gap-2">
                      <Input id={f.key} name={f.key} type="number" min={f.min} max={f.max} step={1} required
                        defaultValue={value(state, current, f.key)} aria-invalid={error ? true : undefined}
                        aria-describedby={error ? `${f.key}-error` : `${f.key}-hint`} />
                      <span className="text-sm text-muted">{f.unit}</span>
                    </div>
                  ) : (
                    <Select id={f.key} name={f.key} defaultValue={value(state, current, f.key)} className="max-w-xs"
                      aria-describedby={error ? `${f.key}-error` : `${f.key}-hint`}>
                      {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </Select>
                  )}
                </FormField>
              </div>
            );
          })}
        </CardContent>
      </Card>
      {note ? <Alert tone="info" title="Dampak perubahan">{note}</Alert> : null}
      <FormMessage state={state} />
      <SubmitButton>Simpan aturan</SubmitButton>
    </form>
  );
}
