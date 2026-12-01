import Link from "next/link";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

/** Tanda logo: salib hijau dengan daun. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={cn("h-9 w-9 shrink-0", className)}>
      <path d="M15 4h10v11h11v10H25v11H15V25H4V15h11z" fill="#10a36f" />
      <path d="M15 4h10v11h11v10H25v11H15V25H4V15h11z" fill="url(#logo-shade)" />
      <path d="M8 34c3-10 11-15 22-15-2 10-9 16-22 15z" fill="#0b6e4f" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M10 32c5-4 10-7 16-9.5" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
      <defs>
        <linearGradient id="logo-shade" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3cc58f" />
          <stop offset="1" stopColor="#087f5b" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function Logo({ href = "/", tone = "default" }: { href?: string; tone?: "default" | "light" }) {
  const [a, b] = siteConfig.name === "SehatKlinik" ? ["Sehat", "Klinik"] : [siteConfig.name, ""];
  return (
    <Link href={href} className="flex items-center gap-2 font-bold">
      <LogoMark />
      <span className={cn("text-xl tracking-tight", tone === "light" ? "text-white" : "text-primary-deep")}>
        {a}<span className={tone === "light" ? "text-white" : "text-primary"}>{b}</span>
      </span>
    </Link>
  );
}
