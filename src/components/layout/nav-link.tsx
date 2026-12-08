"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/config/site";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/client";
import { splitLocale } from "@/i18n/config";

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
  const { locale, t, href: localize } = useI18n();
  // Path tanpa prefix bahasa (server: "/id/x", browser: "/x" atau "/en/x").
  const pathname = splitLocale(usePathname()).path;
  const title = locale === "en" && item.titleEn ? item.titleEn : item.title;
  if (!item.available) {
    return (
      <span
        aria-disabled="true"
        title={t.common.notAvailable}
        className={cn(className, "cursor-not-allowed justify-between opacity-50")}
      >
        {title}
        <span className="rounded-full bg-border px-1.5 text-[10px] font-medium uppercase">{t.common.soon}</span>
      </span>
    );
  }
  const active = exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
  return (
    <Link
      href={localize(item.href)}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={cn(className, active && activeClassName)}
    >
      {title}
    </Link>
  );
}
