import Image from "next/image";
import Link from "@/components/i18n/link";
import { CheckCircle2, Eye, HeartHandshake, Sparkles, Target } from "lucide-react";
import { getActiveDoctors, getActiveServices, getPublishedPage, getSettings } from "@/features/public/queries";
import { getBookingRules } from "@/features/bookings/rules";
import { parseContent, type ContentBlock } from "@/features/cms/content";
import { mediaUrl } from "@/features/cms/media";
import { BookingCta } from "@/components/public/booking-cta";
import { RevealObserver } from "@/components/public/reveal-observer";
import { buttonVariants } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { getI18n } from "@/i18n/server";
import { cmsPageMetadata } from "../cms-page";
import { ContentPending } from "../content-pending";

export const generateMetadata = () => cmsPageMetadata("tentang", "about");

type Part = { title: string; paragraphs: string[]; items: string[] };

/** Pecah konten CMS menjadi pembuka (sebelum `##` pertama) dan bagian-bagian per judul `##`. */
function toParts(blocks: ContentBlock[]) {
  const intro: string[] = [];
  const parts: Part[] = [];
  for (const b of blocks) {
    if (b.type === "heading" && b.level === 2) { parts.push({ title: b.text, paragraphs: [], items: [] }); continue; }
    const cur = parts.at(-1);
    if (b.type === "list") (cur ? cur.items : intro).push(...b.items);
    else if (cur) cur.paragraphs.push(b.text);
    else intro.push(b.text);
  }
  return { intro, parts };
}

const delay = (i: number) => ({ "--reveal-i": i }) as React.CSSProperties;
const EYEBROW = "inline-flex items-center rounded-full border px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.24em]";

export default async function AboutPage() {
  const [page, services, doctors, rules, { hero }, { locale, t }] = await Promise.all([
    getPublishedPage("tentang"), getActiveServices(), getActiveDoctors(), getBookingRules(), getSettings(), getI18n(),
  ]);
  if (!page || !page.content.source.trim()) return <ContentPending title={page?.title ?? t.about.title} intro={t.about.intro} />;

  const { intro, parts } = toParts(parseContent(page.content.source));
  const image = mediaUrl(hero.imagePath) ?? "/images/hero-doctor.webp";
  const stats = [
    { value: services.length, label: t.about.statServices },
    { value: doctors.length, label: t.about.statDoctors },
    ...(rules.bookingEnabled ? [{ value: "24/7", label: t.about.statBooking }] : []),
  ].filter((s) => s.value);

  // Bagian berupa paragraf saja (mis. Visi) dipasangkan dengan bagian daftar berikutnya (mis. Misi).
  const sections: React.ReactNode[] = [];
  let listIndex = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const next = parts[i + 1];
    if (!p.items.length && next?.items.length && !next.paragraphs.length) {
      sections.push(<VisionMission key={i} statement={p} mission={next} />);
      i++;
    } else if (p.items.length) {
      sections.push(listIndex++ % 2 === 0 ? <PillarBand key={i} part={p} /> : <ChipGrid key={i} part={p} />);
    } else {
      sections.push(<ProseBlock key={i} part={p} />);
    }
  }

  return (
    <>
      <RevealObserver />
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-mint via-[#f2fbf7] to-surface">
        <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:grid-cols-[1.1fr_1fr] md:py-20">
          <div className="hero-in space-y-5">
            <span className={`${EYEBROW} border-primary/20 bg-white/70 text-primary`}>{t.about.eyebrow}</span>
            <h1 className="text-3xl font-extrabold leading-[1.1] tracking-tight md:text-5xl">{page.title}</h1>
            {intro.map((text, i) => <p key={i} className="max-w-xl whitespace-pre-line text-foreground/75 md:text-lg">{text}</p>)}
          </div>
          <div data-reveal="zoom" className="relative aspect-[4/3] overflow-hidden rounded-[28px] shadow-[0_30px_80px_-40px_rgba(6,61,56,0.55)]">
            <Image src={image} alt="" fill priority sizes="(min-width: 768px) 520px, 100vw" className="object-cover object-[center_20%]" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#063d38]/40 to-transparent" />
          </div>
        </div>
        {stats.length ? (
          <div className="relative mx-auto max-w-6xl px-4 pb-12">
            <dl className="grid grid-cols-3 divide-x divide-border rounded-[var(--radius-card)] border border-border bg-surface py-5 shadow-[var(--shadow-soft)]">
              {stats.map((s, i) => (
                <div key={s.label} data-reveal style={delay(i)} className="px-2 text-center">
                  <dt className="text-xs text-muted md:text-sm">{s.label}</dt>
                  <dd className="order-first text-2xl font-extrabold text-primary md:text-4xl">{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </section>

      {sections}

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-12 md:py-16">
        <div data-reveal="zoom" className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#063d38] to-[#0e9f8d] p-8 text-white md:p-12">
          <div aria-hidden className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
          <div className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
            <div className="max-w-xl space-y-3">
              <span className={`${EYEBROW} border-white/15 bg-white/10 text-white/80`}>{t.about.ctaEyebrow}</span>
              <h2 className="text-2xl font-bold tracking-tight md:text-4xl">{t.about.ctaTitle}</h2>
              <p className="text-white/75">{t.about.ctaText}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <BookingCta size="lg" />
              <Link href="/dokter" className={buttonVariants({ variant: "outline", size: "lg", className: "rounded-full border-white/40 bg-transparent px-7 text-white hover:bg-white/10" })}>
                {t.about.seeDoctors}
              </Link>
            </div>
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-muted">{t.common.lastUpdated}: {formatDateTime(page.updated_at, locale)} WIB</p>
      </section>
    </>
  );
}

function SectionHead({ title, light = false }: { title: string; light?: boolean }) {
  return (
    <h2 data-reveal className={`text-2xl font-bold tracking-tight md:text-4xl ${light ? "text-white" : ""}`}>{title}</h2>
  );
}

/** Visi (pernyataan besar) + Misi (kartu bernomor). */
function VisionMission({ statement, mission }: { statement: Part; mission: Part }) {
  return (
    <section className="mx-auto grid max-w-6xl gap-6 px-4 py-12 md:grid-cols-[1fr_1.2fr] md:py-16">
      <div data-reveal className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#063d38] to-[#0e9f8d] p-8 text-white md:p-10">
        <Eye aria-hidden className="absolute -bottom-6 -right-6 h-40 w-40 text-white/10" />
        <h2 className="text-sm font-semibold uppercase tracking-[0.24em] text-white/70">{statement.title}</h2>
        {statement.paragraphs.map((text, i) => (
          <p key={i} className="relative mt-4 whitespace-pre-line text-xl font-semibold leading-snug md:text-2xl">{text}</p>
        ))}
      </div>
      <div className="space-y-4">
        <h2 data-reveal className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.24em] text-primary">
          <Target aria-hidden className="h-4 w-4" /> {mission.title}
        </h2>
        <ol className="grid gap-3">
          {mission.items.map((item, i) => (
            <li key={i} data-reveal style={delay(i)} className="flex gap-4 rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)]">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{String(i + 1).padStart(2, "0")}</span>
              <span className="self-center">{item}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Pilar/keunggulan: kartu kaca di pita gradien teal. */
function PillarBand({ part }: { part: Part }) {
  const icons = [HeartHandshake, Sparkles, CheckCircle2, Target];
  return (
    <section className="relative overflow-hidden bg-[radial-gradient(circle_at_top_left,rgba(214,179,106,0.18),transparent_30%),linear-gradient(135deg,#063d38,#0e9f8d)] py-14 md:py-20">
      <div className="mx-auto max-w-6xl space-y-8 px-4">
        <div className="max-w-2xl space-y-3">
          <SectionHead title={part.title} light />
          {part.paragraphs.map((text, i) => <p key={i} data-reveal className="whitespace-pre-line text-white/75">{text}</p>)}
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {part.items.map((item, i) => {
            const Icon = icons[i % icons.length];
            return (
              <li key={i} data-reveal style={delay(i)} className="rounded-[24px] border border-white/15 bg-white/[0.08] p-5 text-white shadow-[0_20px_60px_rgba(0,0,0,0.18)] backdrop-blur-xl">
                <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15"><Icon aria-hidden className="h-5 w-5" /></span>
                <p className="font-medium leading-snug">{item}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Daftar ringkas (mis. Fasilitas): grid kartu kecil berikon centang. */
function ChipGrid({ part }: { part: Part }) {
  return (
    <section className="mx-auto max-w-6xl space-y-6 px-4 py-12 md:py-16">
      <div className="max-w-2xl space-y-2">
        <SectionHead title={part.title} />
        {part.paragraphs.map((text, i) => <p key={i} data-reveal className="whitespace-pre-line text-muted">{text}</p>)}
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {part.items.map((item, i) => (
          <li key={i} data-reveal style={delay(i)} className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)]">
            <CheckCircle2 aria-hidden className="h-5 w-5 shrink-0 text-primary" />
            <span className="text-sm font-medium">{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ProseBlock({ part }: { part: Part }) {
  return (
    <section className="mx-auto max-w-3xl space-y-4 px-4 py-10">
      <SectionHead title={part.title} />
      {part.paragraphs.map((text, i) => <p key={i} data-reveal className="whitespace-pre-line leading-relaxed text-foreground/85">{text}</p>)}
    </section>
  );
}
