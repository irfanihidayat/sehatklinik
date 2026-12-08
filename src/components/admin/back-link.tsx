import Link from "@/components/i18n/link";
import { ArrowLeft } from "lucide-react";

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link prefetch={false} href={href} className="inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-foreground">
      <ArrowLeft className="h-4 w-4" aria-hidden /> {label}
    </Link>
  );
}
