"use client";

import { Languages } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { localizePath, splitLocale } from "@/i18n/config";
import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** Tombol ID | EN: membuka halaman yang sama dalam bahasa lain. */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale } = useI18n();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const { path } = splitLocale(pathname);
  const target = (l: "id" | "en") => localizePath(l, path) + (search ? `?${search}` : "");
  return (
    <div role="group" aria-label="Language / Bahasa" className={cn("inline-flex items-center gap-0.5 rounded-full border border-border bg-surface p-0.5 text-xs font-semibold", className)}>
      <Languages className="mx-1 h-3.5 w-3.5 text-muted" aria-hidden />
      {(["id", "en"] as const).map((l) => (
        <a
          key={l}
          href={target(l)}
          hrefLang={l}
          lang={l}
          aria-current={l === locale ? "true" : undefined}
          className={cn("rounded-full px-2 py-1 uppercase transition-colors", l === locale ? "bg-primary text-white" : "text-muted hover:text-primary")}
        >
          {l}
        </a>
      ))}
    </div>
  );
}
