import Link from "@/components/i18n/link";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

/** Tanda logo SehatinYuk: gelembung chat ("Yuk!" = ajakan) berisi hati dengan tanda plus (kesehatan). */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={cn("h-9 w-9 shrink-0", className)}>
      <defs>
        <linearGradient id="logo-bubble" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#34c48b" />
          <stop offset="1" stopColor="#0b7a55" />
        </linearGradient>
      </defs>
      <path d="M9 3h22a7 7 0 0 1 7 7v15a7 7 0 0 1-7 7H17.5l-7.2 5.6c-.7.5-1.6 0-1.6-.8V32A7 7 0 0 1 2 25V10a7 7 0 0 1 7-7z" fill="url(#logo-bubble)" />
      <path d="M20 27.2s-9.2-5.4-9.2-11.6a4.9 4.9 0 0 1 9.2-2.4 4.9 4.9 0 0 1 9.2 2.4c0 6.2-9.2 11.6-9.2 11.6z" fill="#fff" />
      <path d="M18.6 14.6h2.8v2.8h2.8v2.8h-2.8V23h-2.8v-2.8h-2.8v-2.8h2.8z" fill="#10a36f" />
    </svg>
  );
}

export function Logo({ href = "/", tone = "default" }: { href?: string; tone?: "default" | "light" }) {
  // Wordmark dua warna: "Sehatin" + "Yuk".
  const [a, b] = siteConfig.name.endsWith("Yuk") ? [siteConfig.name.slice(0, -3), "Yuk"] : [siteConfig.name, ""];
  return (
    <Link href={href} aria-label={`${siteConfig.name} — beranda`} className="flex items-center gap-2 font-bold">
      <LogoMark />
      <span className={cn("text-xl tracking-tight", tone === "light" ? "text-white" : "text-primary-deep")}>
        {a}<span className={tone === "light" ? "text-[#7be0b4]" : "text-primary"}>{b}</span>
      </span>
    </Link>
  );
}
