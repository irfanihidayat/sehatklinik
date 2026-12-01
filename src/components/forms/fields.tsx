import { FormField, Input, Textarea } from "@/components/ui/form";
import { Alert } from "@/components/ui/alert";
import type { FormState } from "@/features/auth/form-state";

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
  return <Alert tone={state.status === "success" ? "success" : "danger"}>{state.message}</Alert>;
}
