"use client";

import { useActionState } from "react";
import Link from "next/link";
import { updatePassword } from "@/features/auth/actions";
import { initialFormState } from "@/features/auth/form-state";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { AuthInput } from "./auth-fields";
import { SubmitButton } from "./submit-button";

export function ResetPasswordForm() {
  const [state, action] = useActionState(updatePassword, initialFormState);
  if (state.status === "success") {
    return (
      <div className="space-y-4">
        <Alert tone="success">{state.message}</Alert>
        <Link href="/masuk" className={buttonVariants({ className: "w-full" })}>Lanjut</Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4" noValidate>
      {state.status === "error" && state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <AuthInput name="password" label="Kata sandi baru" type="password" autoComplete="new-password" state={state} />
      <AuthInput name="confirmPassword" label="Ulangi kata sandi baru" type="password" autoComplete="new-password" state={state} />
      <SubmitButton>Simpan kata sandi</SubmitButton>
    </form>
  );
}
