import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/register-form";
import { GoogleButton } from "@/components/auth/google-button";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthCard } from "../auth-card";

export const metadata: Metadata = { title: "Daftar" };

export default function RegisterPage() {
  return (
    <AuthCard
      title="Daftar akun pasien"
      description="Akun diperlukan untuk membuat dan memantau booking."
      footer={{ text: "Sudah punya akun?", href: "/masuk", label: "Masuk" }}
    >
      <Suspense fallback={<Skeleton className="h-12" />}>
        <GoogleButton label="Daftar dengan Google" />
      </Suspense>
      <RegisterForm />
    </AuthCard>
  );
}
