import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/register-form";
import { AuthCard } from "../auth-card";

export const metadata: Metadata = { title: "Daftar" };

export default function RegisterPage() {
  return (
    <AuthCard
      title="Daftar akun pasien"
      description="Akun diperlukan untuk membuat dan memantau booking."
      footer={{ text: "Sudah punya akun?", href: "/masuk", label: "Masuk" }}
    >
      <RegisterForm />
    </AuthCard>
  );
}
