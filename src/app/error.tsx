"use client";

import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto w-full max-w-md space-y-4 p-6">
      <Alert tone="danger" title="Terjadi kesalahan">Halaman tidak dapat dimuat. Silakan coba lagi.</Alert>
      <Button onClick={reset}>Coba lagi</Button>
    </div>
  );
}
