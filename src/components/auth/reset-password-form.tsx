"use client";

import { useActionState } from "react";
import Link from "@/components/i18n/link";
import { updatePassword } from "@/features/auth/actions";
import { initialFormState } from "@/features/auth/form-state";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { AuthInput } from "./auth-fields";
import { SubmitButton } from "./submit-button";
import { useI18n } from "@/i18n/client";
import { ServerText } from "@/components/i18n/server-text";

export function ResetPasswordForm() {
  const [state, action] = useActionState(updatePassword, initialFormState);
  const { t } = useI18n();
  if (state.status === "success") {
    return (
      <div className="space-y-4">
        <Alert tone="success"><ServerText>{state.message}</ServerText></Alert>
        <Link href="/masuk" className={buttonVariants({ className: "w-full" })}>{t.common.next}</Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4" noValidate>
      {state.status === "error" && state.message ? <Alert tone="danger"><ServerText>{state.message}</ServerText></Alert> : null}
      <AuthInput name="password" label={t.auth.newPassword} type="password" autoComplete="new-password" state={state} />
      <AuthInput name="confirmPassword" label={t.auth.confirmNewPassword} type="password" autoComplete="new-password" state={state} />
      <SubmitButton>{t.auth.savePassword}</SubmitButton>
    </form>
  );
}
