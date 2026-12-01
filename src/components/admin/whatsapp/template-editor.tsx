"use client";

import { useActionState, useRef, useState } from "react";
import { saveRule, saveTemplate } from "@/features/notifications/actions";
import { initialFormState } from "@/features/auth/form-state";
import { renderTemplate, SAMPLE_VALUES, TEMPLATE_VARIABLES, validateTemplate } from "@/features/notifications/template";
import { FormMessage } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/form";

type Props = {
  template: { id: string; key: string; name: string; body: string; is_active: boolean };
  rule: { event_key: string; is_enabled: boolean; offset_minutes: number | null } | null;
};

const REMINDER = new Set(["appointment_reminder_1d", "appointment_reminder_same_day"]);

export function TemplateEditor({ template, rule }: Props) {
  const [state, action] = useActionState(saveTemplate, initialFormState);
  const [ruleState, ruleAction] = useActionState(saveRule, initialFormState);
  const [body, setBody] = useState(template.body);
  const ref = useRef<HTMLTextAreaElement>(null);
  const issues = validateTemplate(body);
  const enabled = rule?.is_enabled && template.is_active;

  const insert = (v: string) => {
    const el = ref.current;
    const token = `{{${v}}}`;
    if (!el) return setBody((b) => b + token);
    const [s, e] = [el.selectionStart, el.selectionEnd];
    setBody(body.slice(0, s) + token + body.slice(e));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + token.length, s + token.length); });
  };

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold">{template.name}</p>
          <code className="text-xs text-muted">{template.key}</code>
          <Badge tone={enabled ? "success" : "neutral"}>{enabled ? "Aktif" : "Tidak dikirim"}</Badge>
        </div>

        <form action={action} className="grid gap-4 lg:grid-cols-2">
          <input type="hidden" name="id" value={template.id} />
          <div className="space-y-2">
            <Label htmlFor={`body-${template.key}`}>Isi pesan</Label>
            <Textarea
              ref={ref}
              id={`body-${template.key}`}
              name="body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={1000}
              className="min-h-32 text-sm"
              aria-invalid={issues.length ? true : undefined}
              aria-describedby={`vars-${template.key}`}
            />
            <div id={`vars-${template.key}`} className="flex flex-wrap gap-1" aria-label="Sisipkan variabel">
              {TEMPLATE_VARIABLES.map((v) => (
                <button key={v} type="button" onClick={() => insert(v)} className="rounded-full border border-border px-2 py-0.5 font-mono text-[11px] hover:bg-mint">
                  {`{{${v}}}`}
                </button>
              ))}
            </div>
            {issues.length ? <p role="alert" className="text-xs text-danger">{issues.join(" ")}</p> : null}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="isActive" defaultChecked={template.is_active} className="h-4 w-4 accent-[var(--primary)]" /> Template aktif
            </label>
            <FormMessage state={state} />
            <SubmitButton size="sm" disabled={issues.length > 0}>Simpan template</SubmitButton>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Pratinjau (data contoh)</p>
            <div className="whitespace-pre-wrap rounded-2xl rounded-tl-sm bg-[#dcf8c6] p-3 text-sm text-[#111b21] shadow-sm">
              {renderTemplate(body, SAMPLE_VALUES) || "—"}
            </div>
          </div>
        </form>

        {rule ? (
          <form action={ruleAction} className="flex flex-wrap items-end gap-3 border-t border-border pt-4">
            <input type="hidden" name="eventKey" value={rule.event_key} />
            <label className="flex h-10 items-center gap-2 text-sm">
              <input type="checkbox" name="isEnabled" defaultChecked={rule.is_enabled} className="h-4 w-4 accent-[var(--primary)]" /> Kirim untuk event ini
            </label>
            {REMINDER.has(rule.event_key) ? (
              <div className="space-y-1">
                <Label htmlFor={`off-${rule.event_key}`}>Menit sebelum appointment</Label>
                <Input id={`off-${rule.event_key}`} name="minutesBefore" type="number" className="w-32" defaultValue={String(-(rule.offset_minutes ?? 0))} />
              </div>
            ) : null}
            <SubmitButton size="sm" variant="outline">Simpan aturan</SubmitButton>
            <div className="w-full"><FormMessage state={ruleState} /></div>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
