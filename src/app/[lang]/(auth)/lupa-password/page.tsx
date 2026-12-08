import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { AuthCard } from "../auth-card";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.auth.forgotTitle };
}

export default async function ForgotPasswordPage() {
  const { t } = await getI18n();
  return (
    <AuthCard
      title={t.auth.forgotTitle}
      description={t.auth.forgotDesc}
      footer={{ text: t.auth.rememberPassword, href: "/masuk", label: t.common.login }}
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
