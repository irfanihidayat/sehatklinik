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
  const errorParam = params.get("error");
  const ERRORS: Record<string, string> = {
    link: "Tautan tidak valid atau sudah kedaluwarsa.",
    oauth: "Masuk dengan Google gagal atau dibatalkan. Coba lagi.",
    inactive: "Akun tidak aktif. Hubungi admin klinik.",
    "staff-oauth": "Akun staf/dokter tidak dapat masuk dengan Google. Gunakan email dan kata sandi.",
    rate: "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.",
  };
  const linkError = errorParam ? ERRORS[errorParam] : undefined;
  return (
    <form action={action} className="space-y-4" noValidate>
      {linkError && state.status === "idle" ? (
        <Alert tone="danger">{linkError}</Alert>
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
