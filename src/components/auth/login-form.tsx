"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn } from "@/features/auth/actions";
import { initialFormState } from "@/features/auth/form-state";
import { Alert } from "@/components/ui/alert";
import { AuthInput } from "./auth-fields";
import { SubmitButton } from "./submit-button";

export function LoginForm() {
  const [state, action] = useActionState(signIn, initialFormState);
  const params = useSearchParams();
  const linkError = params.get("error") === "link";
  return (
    <form action={action} className="space-y-4" noValidate>
      {linkError && state.status === "idle" ? (
        <Alert tone="danger">Tautan tidak valid atau sudah kedaluwarsa.</Alert>
      ) : null}
      {state.status === "error" && state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <input type="hidden" name="next" value={params.get("next") ?? ""} />
      <AuthInput key={state.values?.email} name="email" label="Email" type="email" autoComplete="email" state={state} />
      <AuthInput name="password" label="Kata sandi" type="password" autoComplete="current-password" state={state} />
      <div className="flex justify-end">
        <Link href="/lupa-password" className="text-sm font-medium text-primary hover:underline">Lupa kata sandi?</Link>
      </div>
      <SubmitButton>Masuk</SubmitButton>
    </form>
  );
}
