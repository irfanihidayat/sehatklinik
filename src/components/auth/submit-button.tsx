"use client";

import { SubmitButton as BaseSubmitButton } from "@/components/forms/submit-button";
import { useI18n } from "@/i18n/client";

export function SubmitButton({ children, pendingText }: { children: React.ReactNode; pendingText?: string }) {
  const { t } = useI18n();
  return <BaseSubmitButton className="w-full" pendingText={pendingText ?? t.common.processing}>{children}</BaseSubmitButton>;
}
