"use client";

import { createContext, useContext, useMemo } from "react";
import { DEFAULT_LOCALE, localizePath, type Locale } from "./config";
import { getDictionary, type Dictionary } from "./dictionaries";

type I18n = { locale: Locale; t: Dictionary; href: (path: string) => string };

const Ctx = createContext<I18n | null>(null);

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const value = useMemo<I18n>(() => ({ locale, t: getDictionary(locale), href: (p) => localizePath(locale, p) }), [locale]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const FALLBACK: I18n = { locale: DEFAULT_LOCALE, t: getDictionary(DEFAULT_LOCALE), href: (p) => p };

/** Locale + kamus di Client Component. Di luar provider (panel staf) → Bahasa Indonesia. */
export function useI18n(): I18n {
  return useContext(Ctx) ?? FALLBACK;
}
