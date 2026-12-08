"use client";

import { useActionState } from "react";
import Link from "@/components/i18n/link";
import { useSearchParams } from "next/navigation";
import { signIn } from "@/features/auth/actions";
import { initialFormState } from "@/features/auth/form-state";
import { Alert } from "@/components/ui/alert";
import { AuthInput } from "./auth-fields";
import { SubmitButton } from "./submit-button";
import { useI18n } from "@/i18n/client";
import { ServerText } from "@/components/i18n/server-text";

export function LoginForm() {
  const [state, action] = useActionState(signIn, initialFormState);
  const params = useSearchParams();
  const errorParam = params.get("error");
  const { t } = useI18n();
  const ERRORS = t.auth.errors;
  const linkError = errorParam ? ERRORS[errorParam] : undefined;
  return (
    <form action={action} className="space-y-4" noValidate>
      {linkError && state.status === "idle" ? (
        <Alert tone="danger">{linkError}</Alert>
      ) : null}
      {state.status === "error" && state.message ? <Alert tone="danger"><ServerText>{state.message}</ServerText></Alert> : null}
      <input type="hidden" name="next" value={params.get("next") ?? ""} />
      <AuthInput key={state.values?.email} name="email" label={t.auth.email} type="email" autoComplete="email" state={state} />
      <AuthInput name="password" label={t.auth.password} type="password" autoComplete="current-password" state={state} />
      <div className="flex justify-end">
        <Link href="/lupa-password" className="text-sm font-medium text-primary hover:underline">{t.auth.forgotLink}</Link>
      </div>
      <SubmitButton>{t.common.login}</SubmitButton>
    </form>
  );
}
