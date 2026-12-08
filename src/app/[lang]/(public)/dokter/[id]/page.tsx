import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays, ChevronRight, Clock, Stethoscope } from "lucide-react";
import Link from "@/components/i18n/link";
import { getActiveDoctors, getDoctorById } from "@/features/public/queries";
import { getBookingRules } from "@/features/bookings/rules";
import { ServiceCard } from "@/components/public/catalog-cards";
import { DoctorAvatar } from "@/components/public/doctor-avatar";
import { DoctorWeekSchedule } from "@/components/public/doctor-week-schedule";
import { buttonVariants, Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getI18n } from "@/i18n/server";

export async function generateStaticParams() {
  const doctors = await getActiveDoctors();
  return doctors.length ? doctors.map((d) => ({ id: d.id })) : [{ id: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/[lang]/dokter/[id]">): Promise<Metadata> {
  const doctor = await getDoctorById((await params).id);
  return doctor ? { title: doctor.full_name, description: `${doctor.full_name} — ${doctor.specialty}` } : {};
}

const card = "rounded-[1.25rem] border border-border bg-surface shadow-[0_8px_30px_rgb(16_24_40/0.06)]";

export default async function DoctorDetailPage({ params }: PageProps<"/[lang]/dokter/[id]">) {
  const [doctor, rules, { t }] = await Promise.all([getDoctorById((await params).id), getBookingRules(), getI18n()]);
  if (!doctor) notFound();
  const p = t.doctors.profile;
  const practiceDays = new Set(doctor.schedules.map((s) => s.day_of_week)).size;
  const bookHref = `/booking?dokter=${doctor.id}`;

  const facts = [
    { icon: CalendarDays, label: p.practiceDays, value: practiceDays ? p.daysPerWeek(practiceDays) : t.doctors.noSchedule },
    { icon: Stethoscope, label: p.servicesCount, value: p.servicesN(doctor.services.length) },
    { icon: Clock, label: p.timezone, value: "WIB (Asia/Jakarta)" },
  ];
  const tabs = [
    { href: "#tentang", label: p.tabAbout },
    { href: "#jadwal", label: p.tabSchedule },
    { href: "#layanan", label: p.tabServices },
  ];

  return (
    <div className="bg-background">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1 text-sm text-muted">
            <li><Link href="/" className="hover:text-foreground">{p.breadcrumbHome}</Link></li>
            <li aria-hidden><ChevronRight className="h-4 w-4" /></li>
            <li><Link href="/dokter" className="hover:text-foreground">{t.doctors.title}</Link></li>
            <li aria-hidden><ChevronRight className="h-4 w-4" /></li>
            <li aria-current="page" className="font-medium text-foreground">{doctor.full_name}</li>
          </ol>
        </nav>

        {/* Kartu profil */}
        <section className={card}>
          <div className="flex flex-col gap-6 p-6 sm:flex-row md:p-8">
            <DoctorAvatar name={doctor.full_name} alt={t.common.photoOf(doctor.full_name)} photoPath={doctor.photo_path}
              className="aspect-[3/4] w-36 shrink-0 rounded-2xl md:w-44" sizes="176px" />
            <div className="space-y-2">
              <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{doctor.full_name}</h1>
              <p className="font-semibold uppercase tracking-wide text-primary">{doctor.specialty}</p>
              {doctor.services.length ? (
                <ul className="flex flex-wrap gap-2 pt-2">
                  {doctor.services.map((s) => (
                    <li key={s.id} className="rounded-full border border-primary/30 bg-mint px-3 py-1 text-xs font-medium text-primary-deep">{s.name}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>

          <dl className="grid gap-4 border-t border-border px-6 py-5 sm:grid-cols-3 md:px-8">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex gap-3">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
                <div>
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="font-semibold">{value}</dd>
                </div>
              </div>
            ))}
          </dl>

          <div className="flex flex-wrap gap-3 border-t border-border px-6 py-5 md:px-8">
            {rules.bookingEnabled ? (
              <Link href={bookHref} className={buttonVariants({ size: "lg", className: "rounded-xl bg-primary-deep px-7" })}>{t.doctors.bookDoctor}</Link>
            ) : (
              <Button size="lg" className="rounded-xl" disabled title={t.common.bookingClosed}>{t.doctors.bookDoctor}</Button>
            )}
            <a href="#layanan" className={buttonVariants({ size: "lg", variant: "outline", className: "rounded-xl px-7" })}>{p.seeServices}</a>
          </div>

          <nav aria-label={t.doctors.title} className="flex gap-6 overflow-x-auto border-t border-border px-6 md:px-8">
            {tabs.map((tab) => (
              <a key={tab.href} href={tab.href} className="whitespace-nowrap border-b-2 border-transparent py-4 font-medium text-muted hover:border-primary hover:text-primary">
                {tab.label}
              </a>
            ))}
          </nav>
        </section>

        <section id="tentang" className={`${card} scroll-mt-24 p-6 md:p-8`}>
          <h2 className="mb-3 text-lg font-bold">{p.about}</h2>
          <p className="whitespace-pre-line text-muted">{doctor.bio || p.noBio}</p>
        </section>

        <section id="jadwal" className={`${card} scroll-mt-24 p-6 md:p-8`}>
          <div className="mb-4">
            <h2 className="text-lg font-bold">{p.tabSchedule}</h2>
            <p className="text-sm text-muted">{doctor.full_name}</p>
          </div>
          {doctor.schedules.length ? (
            <DoctorWeekSchedule doctorId={doctor.id} schedules={doctor.schedules} bookingEnabled={rules.bookingEnabled} />
          ) : (
            <EmptyState title={t.doctors.noSchedule} />
          )}
        </section>

        <section id="layanan" className={`${card} scroll-mt-24 p-6 md:p-8`}>
          <h2 className="mb-4 text-lg font-bold">{t.doctors.servicesHandled}</h2>
          {doctor.services.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {doctor.services.map((s) => <ServiceCard key={s.id} service={s} />)}
            </div>
          ) : (
            <EmptyState title={t.home.noServices} />
          )}
        </section>
      </div>
    </div>
  );
}
