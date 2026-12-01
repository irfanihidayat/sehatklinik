"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/config/site";
import { cn } from "@/lib/utils";

/**
 * Link navigasi dengan state aktif. Item yang `available: false` dirender
 * sebagai teks nonaktif + label "Segera" — bukan link ke halaman yang belum ada.
 */
export function NavLink({
  item,
  className,
  activeClassName = "bg-mint text-primary-deep",
  exact = false,
  onNavigate,
}: {
  item: NavItem;
  className?: string;
  activeClassName?: string;
  exact?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  if (!item.available) {
    return (
      <span
        aria-disabled="true"
        title="Modul belum tersedia"
        className={cn(className, "cursor-not-allowed justify-between opacity-50")}
      >
        {item.title}
        <span className="rounded-full bg-border px-1.5 text-[10px] font-medium uppercase">Segera</span>
      </span>
    );
  }
  const active = exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={cn(className, active && activeClassName)}
    >
      {item.title}
    </Link>
  );
}
