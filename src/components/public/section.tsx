import Link from "next/link";

export function Section({ title, intro, more, children }: {
  title: string;
  intro?: string;
  more?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 py-12">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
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
    <div className="bg-gradient-to-b from-mint to-background">
      <div className="mx-auto max-w-6xl space-y-2 px-4 py-12">
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{title}</h1>
        {intro ? <p className="max-w-2xl text-muted">{intro}</p> : null}
      </div>
    </div>
  );
}
