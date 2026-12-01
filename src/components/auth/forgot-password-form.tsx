"use client";

import { useActionState } from "react";
import { requestPasswordReset } from "@/features/auth/actions";
import { initialFormState } from "@/features/auth/form-state";
import { Alert } from "@/components/ui/alert";
import { AuthInput } from "./auth-fields";
import { SubmitButton } from "./submit-button";

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordReset, initialFormState);
  if (state.status === "success") return <Alert tone="success">{state.message}</Alert>;
  return (
    <form action={action} className="space-y-4" noValidate>
      <AuthInput key={state.values?.email} name="email" label="Email" type="email" autoComplete="email" state={state} />
      <SubmitButton>Kirim tautan reset</SubmitButton>
    </form>
  );
}
