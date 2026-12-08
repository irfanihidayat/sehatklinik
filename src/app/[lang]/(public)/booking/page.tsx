import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { getBookingCatalog } from "@/features/public/queries";
import { getBookingRules } from "@/features/bookings/rules";
import { getPatientContext } from "@/features/bookings/queries";
import { isRealDate, todayInClinic } from "@/features/schedules/logic";
import { ISO_WITH_OFFSET } from "@/features/bookings/time";
import { BookingWizard, type WizardContext } from "@/components/booking/booking-wizard";
import { NARROW_COLUMN, PageIntro } from "@/components/public/section";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: "Booking", description: t.booking.metaDesc };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function BookingLoader({ searchParams }: { searchParams: PageProps<"/[lang]/booking">["searchParams"] }) {
  await connection(); // "hari ini" & sesi dihitung per request
  const [sp, services, rules, ctx, { t }] = await Promise.all([searchParams, getBookingCatalog(), getBookingRules(), getPatientContext(), getI18n()]);

  if (!rules.bookingEnabled) {
    return <Alert tone="warning" title={t.booking.closedTitle}>{t.booking.closedDesc}</Alert>;
  }

  const context: WizardContext = !ctx
    ? { kind: "anonymous" }
    : ctx.profile.role !== "PATIENT"
      ? { kind: "not-patient" }
      : { kind: "patient", profileName: ctx.profile.fullName, patient: ctx.patient };
  const start = one(sp.mulai);
  const date = one(sp.tanggal);

  return (
    <BookingWizard
      services={services}
      rules={rules}
      today={todayInClinic()}
      context={context}
      initial={{
        serviceSlug: one(sp.layanan),
        doctorId: one(sp.dokter),
        start: start && ISO_WITH_OFFSET.test(start) ? start : undefined,
        // Tanggal di luar rentang booking diabaikan oleh SlotPicker.
        date: date && isRealDate(date) ? date : undefined,
      }}
    />
  );
}

export default async function BookingPage(props: PageProps<"/[lang]/booking">) {
  const { t } = await getI18n();
  return (
    <>
      <PageIntro narrow title={t.booking.title} intro={t.booking.intro} />
      <section className={`${NARROW_COLUMN} py-6`}>
        <Suspense fallback={<Skeleton className="h-96" />}>
          <BookingLoader searchParams={props.searchParams} />
        </Suspense>
      </section>
    </>
  );
}
