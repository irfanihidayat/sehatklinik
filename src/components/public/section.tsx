import Link from "next/link";
import { cn } from "@/lib/utils";

export function Section({ title, intro, more, center = false, className, children }: {
  title: string;
  intro?: string;
  more?: { href: string; label: string };
  center?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("mx-auto max-w-6xl space-y-8 px-4 py-12 md:py-16", className)}>
      <div className={cn("flex flex-col gap-2", center ? "items-center text-center" : "sm:flex-row sm:items-end sm:justify-between")}>
        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h2>
          {intro ? <p className="text-muted">{intro}</p> : null}
        </div>
        {more ? <Link href={more.href} className="text-sm font-semibold text-primary hover:underline">{more.label}</Link> : null}
      </div>
      {children}
    </section>
  );
}

export function PageIntro({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="relative overflow-hidden bg-gradient-to-br from-mint via-[#f2fbf7] to-surface">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative mx-auto max-w-6xl space-y-3 px-4 py-12 md:py-16">
        <h1 className="text-3xl font-extrabold tracking-tight md:text-5xl">{title}</h1>
        {intro ? <p className="max-w-2xl text-muted md:text-lg">{intro}</p> : null}
      </div>
    </div>
  );
}
