import { FormField, Input, Select, Textarea } from "@/components/ui/form";
import { Alert } from "@/components/ui/alert";
import type { FormState } from "@/features/auth/form-state";
import { ServerText } from "@/components/i18n/server-text";

type Common = { name: string; id?: string; label: string; state: FormState; hint?: string; defaultValue?: string };

function describedBy(name: string, error?: string, hint?: string) {
  return error ? `${name}-error` : hint ? `${name}-hint` : undefined;
}

/** Input terhubung ke FormState: error inline + mempertahankan nilai setelah validasi gagal. */
export function TextField({ name, id = name, label, state, hint, defaultValue, ...props }: Common & Omit<React.ComponentProps<"input">, "name" | "defaultValue">) {
  const error = state.fieldErrors?.[name]?.[0];
  return (
    <FormField id={id} label={label} error={error} hint={hint}>
      <Input
        id={id}
        name={name}
        defaultValue={state.values?.[name] ?? defaultValue}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        {...props}
      />
    </FormField>
  );
}

export function TextAreaField({ name, id = name, label, state, hint, defaultValue, ...props }: Common & Omit<React.ComponentProps<"textarea">, "name" | "defaultValue">) {
  const error = state.fieldErrors?.[name]?.[0];
  return (
    <FormField id={id} label={label} error={error} hint={hint}>
      <Textarea
        id={id}
        name={name}
        defaultValue={state.values?.[name] ?? defaultValue}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        {...props}
      />
    </FormField>
  );
}

/** Pesan hasil aksi (sukses/gagal) di atas form. */
export function FormMessage({ state }: { state: FormState }) {
  if (!state.message || state.status === "idle") return null;
  return <Alert tone={state.status === "success" ? "success" : "danger"}><ServerText>{state.message}</ServerText></Alert>;
}

export function SelectField({ name, id = name, label, state, hint, defaultValue, children, ...props }: Common & Omit<React.ComponentProps<"select">, "name" | "defaultValue">) {
  const error = state.fieldErrors?.[name]?.[0];
  return (
    <FormField id={id} label={label} error={error} hint={hint}>
      <Select
        id={id}
        name={name}
        defaultValue={state.values?.[name] ?? defaultValue}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        {...props}
      >
        {children}
      </Select>
    </FormField>
  );
}

/** Kumpulan checkbox dengan nama sama (dikirim sebagai beberapa nilai FormData). */
export function CheckboxGroup({ name, legend, options, defaultChecked, hint, emptyText }: {
  name: string;
  legend: string;
  options: { value: string; label: string; note?: string }[];
  defaultChecked: string[];
  hint?: string;
  emptyText?: string;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{legend}</legend>
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
      {options.length === 0 ? <p className="text-sm text-muted">{emptyText ?? "Belum ada pilihan."}</p> : null}
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label key={o.value} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-mint">
            <input type="checkbox" name={name} value={o.value} defaultChecked={defaultChecked.includes(o.value)} className="h-4 w-4 accent-[var(--primary)]" />
            <span>{o.label}</span>
            {o.note ? <span className="ml-auto text-xs text-muted">{o.note}</span> : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
