import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { AuthCard } from "../auth-card";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.auth.resetTitle, robots: { index: false } };
}

/** Diakses dari tautan email; sesi recovery dibuat oleh /auth/confirm dan divalidasi di server action. */
export default async function ResetPasswordPage() {
  const { t } = await getI18n();
  return (
    <AuthCard title={t.auth.resetTitle} description={t.auth.resetDesc}>
      <ResetPasswordForm />
    </AuthCard>
  );
}
