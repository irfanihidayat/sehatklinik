"use client";

import { useActionState } from "react";
import { signUp } from "@/features/auth/actions";
import { initialFormState } from "@/features/auth/form-state";
import { Alert } from "@/components/ui/alert";
import { AuthInput } from "./auth-fields";
import { SubmitButton } from "./submit-button";
import { useI18n } from "@/i18n/client";
import { ServerText } from "@/components/i18n/server-text";

export function RegisterForm() {
  const [state, action] = useActionState(signUp, initialFormState);
  const { t } = useI18n();
  if (state.status === "success") return <Alert tone="success"><ServerText>{state.message}</ServerText></Alert>;
  const k = JSON.stringify(state.values ?? {});
  return (
    <form action={action} className="space-y-4" noValidate key={k}>
      {state.status === "error" && state.message ? <Alert tone="danger"><ServerText>{state.message}</ServerText></Alert> : null}
      <AuthInput name="fullName" label={t.auth.fullName} autoComplete="name" state={state} />
      <AuthInput name="phone" label={t.auth.whatsapp} type="tel" autoComplete="tel" inputMode="tel" hint={t.auth.phoneHint} state={state} />
      <AuthInput name="email" label={t.auth.email} type="email" autoComplete="email" state={state} />
      <AuthInput name="password" label={t.auth.password} type="password" autoComplete="new-password" hint={t.auth.passwordHint} state={state} />
      <AuthInput name="confirmPassword" label={t.auth.confirmPassword} type="password" autoComplete="new-password" state={state} />
      <SubmitButton>{t.common.register}</SubmitButton>
    </form>
  );
}
