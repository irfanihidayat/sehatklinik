import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/register-form";
import { GoogleButton } from "@/components/auth/google-button";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthCard } from "../auth-card";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.auth.registerMeta };
}

export default async function RegisterPage() {
  const { t } = await getI18n();
  return (
    <AuthCard
      title={t.auth.registerTitle}
      description={t.auth.registerDesc}
      footer={{ text: t.auth.haveAccount, href: "/masuk", label: t.common.login }}
    >
      <Suspense fallback={<Skeleton className="h-12" />}>
        <GoogleButton label={t.auth.googleRegister} />
      </Suspense>
      <RegisterForm />
    </AuthCard>
  );
}
