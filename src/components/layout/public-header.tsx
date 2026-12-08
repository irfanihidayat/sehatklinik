import { Suspense } from "react";
import Link from "@/components/i18n/link";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { getI18n } from "@/i18n/server";
import { ArrowRight } from "lucide-react";
import { homeNavItem, publicNav, type NavItem } from "@/config/site";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "./logo";
import { NavLink } from "./nav-link";
import { PublicMobileNav } from "./public-mobile-nav";

/** Menu utama desktop (FAQ tetap tersedia di menu mobile & footer). */
const HEADER_NAV: NavItem[] = [
  homeNavItem,
  ...publicNav.filter((i) => i.href !== "/faq"),
];

export async function PublicHeader() {
  const { t } = await getI18n();
  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 md:h-20">
        <Logo />
        <nav aria-label={t.common.mainNav} className="hidden items-center gap-1 lg:flex">
          {HEADER_NAV.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              exact={item.href === "/"}
              className="rounded-full px-3 py-2 text-sm font-medium text-foreground/80 hover:text-primary"
              activeClassName="text-primary font-semibold"
            />
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Suspense fallback={null}><LanguageSwitcher /></Suspense>
          <Link href="/masuk" className={buttonVariants({ variant: "ghost", size: "sm", className: "hidden rounded-full sm:inline-flex" })}>
            {t.common.login}
          </Link>
          <Link href="/booking" className={buttonVariants({ size: "md", className: "hidden rounded-full px-5 shadow-sm lg:inline-flex" })}>
            {t.common.bookNow} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <PublicMobileNav />
        </div>
      </div>
    </header>
  );
}
