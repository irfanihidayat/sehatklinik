"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { publicNav } from "@/config/site";
import { Button, buttonVariants } from "@/components/ui/button";
import { NavLink } from "./nav-link";

export function PublicMobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <div className="md:hidden">
      <Button
        variant="ghost"
        size="icon"
        aria-label={open ? "Tutup menu" : "Buka menu"}
        aria-expanded={open}
        aria-controls="public-mobile-menu"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </Button>
      {open ? (
        <nav
          id="public-mobile-menu"
          aria-label="Navigasi utama"
          className="absolute inset-x-0 top-16 border-b border-border bg-surface px-4 pb-4 shadow-lg"
        >
          <ul className="flex flex-col py-2">
            {publicNav.map((item) => (
              <li key={item.href}>
                <NavLink
                  item={item}
                  onNavigate={() => setOpen(false)}
                  className="flex items-center rounded-lg px-3 py-3 font-medium"
                />
              </li>
            ))}
          </ul>
          <Link href="/masuk" onClick={() => setOpen(false)} className={buttonVariants({ variant: "outline", className: "w-full" })}>
            Masuk
          </Link>
        </nav>
      ) : null}
    </div>
  );
}
