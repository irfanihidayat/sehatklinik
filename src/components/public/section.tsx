import Link from "@/components/i18n/link";
import { cn } from "@/lib/utils";

export function Section({ title, intro, more, center = false, reveal = false, className, children }: {
  title: string;
  intro?: string;
  more?: { href: string; label: string };
  center?: boolean;
  /** Tandai judul section untuk animasi reveal (butuh <RevealObserver/> di halaman). */
  reveal?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("mx-auto max-w-6xl space-y-8 px-4 py-12 md:py-16", className)}>
      <div data-reveal={reveal ? "" : undefined} className={cn("flex flex-col gap-2", center ? "items-center text-center" : "sm:flex-row sm:items-end sm:justify-between")}>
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

/** Kolom sempit ala aplikasi: penuh di ponsel; 30% lebar layar (360–460 px) di layar besar. */
export const NARROW_COLUMN = "mx-auto w-full px-4 md:w-[30vw] md:min-w-[360px] md:max-w-[460px]";

export function PageIntro({ title, intro, narrow = false }: { title: string; intro?: string; narrow?: boolean }) {
  if (narrow) {
    return (
      <div className="bg-gradient-to-br from-mint via-[#f2fbf7] to-surface">
        <div className={`${NARROW_COLUMN} space-y-1 py-6`}>
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          {intro ? <p className="text-sm text-muted">{intro}</p> : null}
        </div>
      </div>
    );
  }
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
