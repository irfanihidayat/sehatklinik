import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { GoogleButton } from "@/components/auth/google-button";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthCard } from "../auth-card";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage() {
  return (
    <AuthCard
      title="Masuk"
      description="Masuk ke akun SehatKlinik Anda."
      footer={{ text: "Belum punya akun?", href: "/daftar", label: "Daftar sebagai pasien" }}
    >
      <Suspense fallback={<Skeleton className="h-64" />}>
        <GoogleButton label="Masuk dengan Google" />
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
