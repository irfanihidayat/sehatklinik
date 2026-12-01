import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { AuthCard } from "../auth-card";

export const metadata: Metadata = { title: "Lupa kata sandi" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Lupa kata sandi"
      description="Masukkan email akun Anda untuk menerima tautan reset."
      footer={{ text: "Ingat kata sandi?", href: "/masuk", label: "Masuk" }}
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
