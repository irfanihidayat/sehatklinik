import { patientNav } from "@/config/site";
import { Logo } from "./logo";
import { NavLink } from "./nav-link";

/** Portal pasien: top bar + bottom navigation di mobile (UI_UX_SPEC §3.17). */
export function PatientShell({ userMenu, children }: { userMenu?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <Logo href="/patient" />
          <nav aria-label="Navigasi pasien" className="hidden gap-1 md:flex">
            {patientNav.map((item) => (
              <NavLink key={item.href} item={item} exact={item.href === "/patient"} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted" />
            ))}
          </nav>
          {userMenu}
        </div>
      </header>
      <main className="mx-auto w-full flex-1 px-4 py-4 pb-24 md:w-[30vw] md:min-w-[360px] md:max-w-[460px] md:py-6">{children}</main>
      <nav aria-label="Navigasi pasien" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface md:hidden">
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
