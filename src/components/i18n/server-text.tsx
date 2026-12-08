"use client";

import { useI18n } from "@/i18n/client";
import { translateServerMessage } from "@/i18n/server-messages";

/** Tampilkan pesan dari server sesuai bahasa halaman. */
export function ServerText({ children }: { children?: string | null }) {
  const { locale } = useI18n();
  return children ? <>{translateServerMessage(locale, children)}</> : null;
}
