import type { Metadata } from "next";
import { Clock, Mail, MapPin, MessageCircle, Navigation, Phone } from "lucide-react";
import { siteConfig } from "@/config/site";
import { getSettings } from "@/features/public/queries";
import { PageIntro } from "@/components/public/section";
import { buttonVariants } from "@/components/ui/button";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.nav.contact, description: t.contact.metaDesc };
}

function waLink(n: string) {
  const digits = n.replace(/\D/g, "").replace(/^0/, "62");
  return digits ? `https://wa.me/${digits}` : null;
}

export default async function ContactPage() {
  const [{ clinic }, { locale, t }] = await Promise.all([getSettings(), getI18n()]);
  const q = encodeURIComponent(siteConfig.mapAddress);
  const embedUrl = `https://www.google.com/maps?q=${q}&output=embed&hl=${locale}`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${q}`;
  const wa = clinic.whatsapp ? waLink(clinic.whatsapp) : null;
  const tel = clinic.phone ? `tel:${clinic.phone.replace(/[^\d+]/g, "")}` : null;

  const cards = [
    { icon: MapPin, label: t.contact.address, value: clinic.address || siteConfig.mapAddress, href: directionsUrl },
    clinic.phone && tel && { icon: Phone, label: t.contact.phone, value: clinic.phone, href: tel },
    clinic.whatsapp && wa && { icon: MessageCircle, label: t.contact.whatsapp, value: clinic.whatsapp, href: wa },
    clinic.email && { icon: Mail, label: t.contact.email, value: clinic.email, href: `mailto:${clinic.email}` },
    clinic.hours && { icon: Clock, label: t.contact.hours, value: clinic.hours },
  ].filter(Boolean) as { icon: typeof MapPin; label: string; value: string; href?: string }[];

  return (
    <>
      <PageIntro title={t.contact.title} intro={t.contact.intro} />
      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {wa ? (
                <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "lg" })}>
                  <MessageCircle className="h-5 w-5" aria-hidden /> {t.contact.chatWa}
                </a>
              ) : null}
              {tel ? (
                <a href={tel} className={buttonVariants({ size: "lg", variant: "outline" })}>
                  <Phone className="h-5 w-5" aria-hidden /> {t.contact.call}
                </a>
              ) : null}
            </div>
            <ul className="space-y-3">
              {cards.map(({ icon: Icon, label, value, href }) => {
                const body = (
                  <>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-mint text-primary">
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold uppercase tracking-wide text-muted">{label}</span>
                      <span className="block whitespace-pre-line break-words font-medium">{value}</span>
                    </span>
                  </>
                );
                const cls = "flex items-start gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-4";
                return (
                  <li key={label}>
                    {href ? (
                      <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className={`${cls} transition-colors hover:border-primary hover:bg-mint/30`}>{body}</a>
                    ) : (
                      <div className={cls}>{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
            <iframe
              title={t.contact.mapTitle(clinic.name)}
              src={embedUrl}
              className="block h-[320px] w-full border-0 lg:h-[460px]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="flex min-w-0 items-start gap-2 text-sm text-muted">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                <span>{siteConfig.mapAddress}</span>
              </p>
              <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "secondary" })}>
                <Navigation className="h-4 w-4" aria-hidden /> {t.contact.directions}
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
