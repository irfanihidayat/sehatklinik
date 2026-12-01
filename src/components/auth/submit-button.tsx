"use client";

import { SubmitButton as BaseSubmitButton } from "@/components/forms/submit-button";

export function SubmitButton({ children, pendingText = "Memproses…" }: { children: React.ReactNode; pendingText?: string }) {
  return <BaseSubmitButton className="w-full" pendingText={pendingText}>{children}</BaseSubmitButton>;
}
