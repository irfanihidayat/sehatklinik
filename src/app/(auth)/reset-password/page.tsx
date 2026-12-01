import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { AuthCard } from "../auth-card";

export const metadata: Metadata = { title: "Atur ulang kata sandi", robots: { index: false } };

/** Diakses dari tautan email; sesi recovery dibuat oleh /auth/confirm dan divalidasi di server action. */
export default function ResetPasswordPage() {
  return (
    <AuthCard title="Atur ulang kata sandi" description="Buat kata sandi baru untuk akun Anda.">
      <ResetPasswordForm />
    </AuthCard>
  );
}
