import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { GoogleButton } from "@/components/auth/google-button";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthCard } from "../auth-card";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.auth.loginTitle };
}

export default async function LoginPage() {
  const { t } = await getI18n();
  return (
    <AuthCard
      title={t.auth.loginTitle}
      description={t.auth.loginDesc}
      footer={{ text: t.auth.noAccount, href: "/daftar", label: t.auth.registerAsPatient }}
    >
      <Suspense fallback={<Skeleton className="h-64" />}>
        <GoogleButton label={t.auth.googleLogin} />
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
