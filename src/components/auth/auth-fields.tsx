import { FormField, Input } from "@/components/ui/form";
import type { FormState } from "@/features/auth/form-state";

/** Input + label + pesan error yang terhubung via aria-describedby. */
export function AuthInput({
  name,
  label,
  state,
  hint,
  ...props
}: { name: string; label: string; state: FormState; hint?: string } & React.ComponentProps<"input">) {
  const error = state.fieldErrors?.[name]?.[0];
  return (
    <FormField id={name} label={label} error={error} hint={hint}>
      <Input
        id={name}
        name={name}
        defaultValue={state.values?.[name]}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : hint ? `${name}-hint` : undefined}
        required
        {...props}
      />
    </FormField>
  );
}
