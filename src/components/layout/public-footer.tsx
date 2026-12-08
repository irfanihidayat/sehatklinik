import Link from "@/components/i18n/link";
import { getI18n } from "@/i18n/server";
import { trs } from "@/i18n/content";
import { cacheLife } from "next/cache";
import { Mail, MapPin, Phone } from "lucide-react";
import { legalNav, publicNav } from "@/config/site";
import { getSettings } from "@/features/public/queries";
import { Logo } from "./logo";

/** Tahun berjalan; di-cache agar tidak memicu IO sinkron saat prerender. */
async function currentYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export async function PublicFooter() {
  const [{ clinic }, year, { locale, t }] = await Promise.all([getSettings(), currentYear(), getI18n()]);
  const label = (i: { title: string; titleEn?: string }) => (locale === "en" && i.titleEn ? i.titleEn : i.title);
  return (
    <footer className="mt-auto bg-primary-deep text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1.4fr]">
        <div className="space-y-3">
          <Logo tone="light" />
          <p className="text-sm text-white/75">{t.footer.tagline}</p>
        </div>
        <nav aria-label={t.footer.footerNav} className="hidden md:block">
          <p className="mb-3 text-sm font-semibold">{t.footer.navigation}</p>
          <ul className="space-y-2 text-sm text-white/75">
            <li><Link href="/" className="hover:text-white">{t.common.home}</Link></li>
            {publicNav.map((i) => (
              <li key={i.href}><Link href={i.href} className="hover:text-white">{label(i)}</Link></li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="mb-3 text-sm font-semibold">{t.footer.contactUs}</p>
          <ul className="space-y-3 text-sm text-white/75">
            {clinic.phone ? (
              <li className="flex items-start gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><a href={`tel:${clinic.phone.replace(/[^\d+]/g, "")}`} className="hover:text-white">{clinic.phone}</a></li>
            ) : null}
            {clinic.email ? (
              <li className="flex items-start gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><a href={`mailto:${clinic.email}`} className="break-all hover:text-white">{clinic.email}</a></li>
            ) : null}
            {clinic.address ? (
              <li className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span className="whitespace-pre-line">{trs(locale, clinic, "address")}</span></li>
            ) : null}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/15">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-white/70 sm:flex-row sm:items-center sm:justify-between">
          <p>{t.footer.rights(year, clinic.name)}</p>
          <nav aria-label={t.footer.legal} className="flex gap-2">
            {legalNav.map((i, idx) => (
              <span key={i.href} className="flex gap-2">
                {idx > 0 ? <span aria-hidden>|</span> : null}
                <Link href={i.href} className="hover:text-white">{label(i)}</Link>
              </span>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
