"use client";

import { useActionState } from "react";
import { signUp } from "@/features/auth/actions";
import { initialFormState } from "@/features/auth/form-state";
import { Alert } from "@/components/ui/alert";
import { AuthInput } from "./auth-fields";
import { SubmitButton } from "./submit-button";

export function RegisterForm() {
  const [state, action] = useActionState(signUp, initialFormState);
  if (state.status === "success") return <Alert tone="success">{state.message}</Alert>;
  const k = JSON.stringify(state.values ?? {});
  return (
    <form action={action} className="space-y-4" noValidate key={k}>
      {state.status === "error" && state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <AuthInput name="fullName" label="Nama lengkap" autoComplete="name" state={state} />
      <AuthInput name="phone" label="Nomor WhatsApp" type="tel" autoComplete="tel" inputMode="tel" hint="Contoh: 081234567890" state={state} />
      <AuthInput name="email" label="Email" type="email" autoComplete="email" state={state} />
      <AuthInput name="password" label="Kata sandi" type="password" autoComplete="new-password" hint="Minimal 8 karakter." state={state} />
      <AuthInput name="confirmPassword" label="Ulangi kata sandi" type="password" autoComplete="new-password" state={state} />
      <SubmitButton>Daftar</SubmitButton>
    </form>
  );
}
