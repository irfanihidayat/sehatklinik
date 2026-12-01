import { TextField } from "@/components/forms/fields";

/** Field form auth: sama dengan TextField, wajib diisi secara default. */
export function AuthInput(props: React.ComponentProps<typeof TextField>) {
  return <TextField required {...props} />;
}
