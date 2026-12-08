"use client";

import { useActionState } from "react";
import { requestPasswordReset } from "@/features/auth/actions";
import { initialFormState } from "@/features/auth/form-state";
import { Alert } from "@/components/ui/alert";
import { AuthInput } from "./auth-fields";
import { SubmitButton } from "./submit-button";
import { useI18n } from "@/i18n/client";
import { ServerText } from "@/components/i18n/server-text";

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordReset, initialFormState);
  const { t } = useI18n();
  if (state.status === "success") return <Alert tone="success"><ServerText>{state.message}</ServerText></Alert>;
  return (
    <form action={action} className="space-y-4" noValidate>
      <AuthInput key={state.values?.email} name="email" label={t.auth.email} type="email" autoComplete="email" state={state} />
      <SubmitButton>{t.auth.sendReset}</SubmitButton>
    </form>
  );
}
