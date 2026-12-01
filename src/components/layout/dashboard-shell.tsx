"use client";

import { useContext, useMemo, useState } from "react";
import { Menu, X } from "lucide-react";
import type { NavItem } from "@/config/site";
import type { AppRole } from "@/lib/auth/roles";
import { Button } from "@/components/ui/button";
import { Logo } from "./logo";
import { NavLink } from "./nav-link";
import { NavRoleContext } from "./nav-role";

const linkClass =
  "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted hover:bg-mint hover:text-foreground";

function SidebarNav({ items, rootHref, onNavigate }: { items: NavItem[]; rootHref: string; onNavigate?: () => void }) {
  const { role } = useContext(NavRoleContext);
  // Menu terbatas baru tampil setelah role diketahui (mencegah kilasan menu admin untuk resepsionis).
  const visible = items.filter((i) => !i.roles || (role !== null && i.roles.includes(role)));
  return (
    <ul className="flex flex-col gap-1">
      {visible.map((item) => (
        <li key={item.href}>
          <NavLink item={item} exact={item.href === rootHref} className={linkClass} onNavigate={onNavigate} />
        </li>
      ))}
    </ul>
  );
}

/** Shell admin/dokter: sidebar di desktop, drawer di mobile (UI_UX_SPEC §2, §3.17). */
export function DashboardShell({
  label,
  rootHref,
  items,
  userMenu,
  children,
}: {
  label: string;
  rootHref: string;
  items: NavItem[];
  userMenu?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<AppRole | null>(null);
  const navRole = useMemo(() => ({ role, setRole }), [role]);
  return (
    <NavRoleContext value={navRole}>
    <div className="flex min-h-screen flex-1">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 overflow-y-auto border-r border-border bg-surface p-4 lg:flex">
        <Logo href={rootHref} />
        <nav aria-label={`Navigasi ${label}`}>
          <SidebarNav items={items} rootHref={rootHref} />
        </nav>
      </aside>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button aria-label="Tutup menu" className="absolute inset-0 bg-foreground/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col gap-6 overflow-y-auto bg-surface p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <Logo href={rootHref} />
              <Button variant="ghost" size="icon" aria-label="Tutup menu" onClick={() => setOpen(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            <nav aria-label={`Navigasi ${label}`}>
              <SidebarNav items={items} rootHref={rootHref} onNavigate={() => setOpen(false)} />
            </nav>
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Buka menu" aria-expanded={open} onClick={() => setOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>
          <span className="text-sm font-semibold text-muted">{label}</span>
          <div className="ml-auto">{userMenu}</div>
        </header>
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
    </NavRoleContext>
  );
}
