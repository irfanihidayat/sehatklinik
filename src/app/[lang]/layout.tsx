import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSettings } from "@/features/public/queries";
import { RootDocument } from "@/components/layout/root-document";
import { isLocale, LOCALES } from "@/i18n/config";
import { I18nProvider } from "@/i18n/client";
import { trs } from "@/i18n/content";
import "../globals.css";

export async function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const locale = isLocale(lang) ? lang : "id";
  const { seo, clinic } = await getSettings();
  return {
    title: { default: trs(locale, seo, "title"), template: `%s · ${clinic.name}` },
    description: trs(locale, seo, "description"),
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return (
    <RootDocument lang={lang}>
      <I18nProvider locale={lang}>{children}</I18nProvider>
    </RootDocument>
  );
}
