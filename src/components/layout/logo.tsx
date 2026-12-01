import Link from "next/link";
import { HeartPulse } from "lucide-react";
import { siteConfig } from "@/config/site";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2 font-bold text-primary-deep">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white">
        <HeartPulse className="h-5 w-5" aria-hidden />
      </span>
      <span className="text-lg tracking-tight">{siteConfig.name}</span>
    </Link>
  );
}
