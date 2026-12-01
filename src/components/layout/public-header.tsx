import Link from "next/link";
import { publicNav } from "@/config/site";
import { buttonVariants } from "@/components/ui/button";
import { Logo } from "./logo";
import { NavLink } from "./nav-link";
import { PublicMobileNav } from "./public-mobile-nav";

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Logo />
        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
          {publicNav.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted hover:text-foreground"
              activeClassName="text-primary-deep"
            />
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/masuk" className={buttonVariants({ variant: "outline", size: "sm", className: "hidden sm:inline-flex" })}>
            Masuk
          </Link>
          <PublicMobileNav />
        </div>
      </div>
    </header>
  );
}
