"use client";

import { useState } from "react";
import Link from "@/components/i18n/link";
import { useI18n } from "@/i18n/client";
import { Menu, X } from "lucide-react";
import { homeNavItem, publicNav } from "@/config/site";
import { Button, buttonVariants } from "@/components/ui/button";
import { NavLink } from "./nav-link";

export function PublicMobileNav() {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  return (
    <div className="lg:hidden">
      <Button
        variant="ghost"
        size="icon"
        aria-label={open ? t.common.closeMenu : t.common.openMenu}
        aria-expanded={open}
        aria-controls="public-mobile-menu"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </Button>
      {open ? (
        <nav
          id="public-mobile-menu"
          aria-label={t.common.mainNav}
          className="absolute inset-x-0 top-16 border-b md:top-20 border-border bg-surface px-4 pb-4 shadow-lg"
        >
          <ul className="flex flex-col py-2">
            {[homeNavItem, ...publicNav].map((item) => (
              <li key={item.href}>
                <NavLink
                  item={item}
                  exact={item.href === "/"}
                  onNavigate={() => setOpen(false)}
                  className="flex items-center rounded-lg px-3 py-3 font-medium"
                />
              </li>
            ))}
          </ul>
          <div className="grid gap-2">
            <Link href="/booking" onClick={() => setOpen(false)} className={buttonVariants({ className: "w-full rounded-full" })}>
              {t.common.bookNow}
            </Link>
            <Link href="/masuk" onClick={() => setOpen(false)} className={buttonVariants({ variant: "outline", className: "w-full rounded-full" })}>
              {t.common.login}
            </Link>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
