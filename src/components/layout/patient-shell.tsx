import { patientNav } from "@/config/site";
import { Logo } from "./logo";
import { NavLink } from "./nav-link";
import { getI18n } from "@/i18n/server";
import { localizePath } from "@/i18n/config";
import { Suspense } from "react";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";

/** Portal pasien: top bar + bottom navigation di mobile (UI_UX_SPEC §3.17). */
export async function PatientShell({ userMenu, children }: { userMenu?: React.ReactNode; children: React.ReactNode }) {
  const { locale, t } = await getI18n();
  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <Logo href={localizePath(locale, "/patient")} />
          <nav aria-label={t.patient.nav} className="hidden gap-1 md:flex">
            {patientNav.map((item) => (
              <NavLink key={item.href} item={item} exact={item.href === "/patient"} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted" />
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Suspense fallback={null}><LanguageSwitcher className="hidden sm:inline-flex" /></Suspense>
            {userMenu}
          </div>
        </div>
      </header>
      <main className="mx-auto w-full flex-1 px-4 py-4 pb-24 md:w-[30vw] md:min-w-[360px] md:max-w-[460px] md:py-6">{children}</main>
      <nav aria-label={t.patient.nav} className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface md:hidden">
        <ul className="grid grid-cols-3">
          {patientNav.map((item) => (
            <li key={item.href}>
              <NavLink item={item} exact={item.href === "/patient"} className="flex flex-col items-center gap-1 px-2 py-3 text-xs font-medium text-muted" activeClassName="text-primary" />
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
