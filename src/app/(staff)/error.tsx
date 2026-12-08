"use client";

import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { useI18n } from "@/i18n/client";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  return (
    <div className="mx-auto w-full max-w-md space-y-4 p-6">
      <Alert tone="danger" title={t.error.title}>{t.error.desc}</Alert>
      <Button onClick={reset}>{t.common.retry}</Button>
    </div>
  );
}
