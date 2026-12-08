import type { Metadata } from "next";
import Link from "next/link";
import { readRulesForEdit } from "@/features/rules/queries";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/utils";
import { BookingRulesTab, CancellationRulesTab, PaymentRulesTab } from "./rules-tabs";

export const metadata: Metadata = { title: "Aturan" };

const TABS = [
  ["booking", "Booking"],
  ["pembayaran", "Pembayaran"],
  ["pembatalan", "Pembatalan & Reschedule"],
  ["notifikasi", "Notifikasi"],
  ["operasional", "Operasional Klinik"],
] as const;

export default async function RulesPage({ searchParams }: PageProps<"/admin/rules">) {
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? (sp.tab as (typeof TABS)[number][0]) : "booking";
  const current = await readRulesForEdit();

  return (
    <div className="space-y-6">
      <PageHeader title="Aturan" description="Perubahan divalidasi di server, tercatat di audit log, dan berlaku tanpa deployment." />
      <nav aria-label="Kelompok aturan" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
        {TABS.map(([k, label]) => (
          <Link prefetch={false} key={k} href={`/admin/rules?tab=${k}`} aria-current={tab === k ? "page" : undefined}
            className={cn("whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium", tab === k ? "bg-mint text-primary-deep" : "text-muted hover:bg-mint/60")}>
            {label}
          </Link>
        ))}
      </nav>
      {tab === "booking" ? <BookingRulesTab current={current} /> : null}
      {tab === "pembayaran" ? <PaymentRulesTab current={current} /> : null}
      {tab === "pembatalan" ? <CancellationRulesTab current={current} /> : null}
      {tab === "notifikasi" ? (
        <Alert tone="info" title="Aturan notifikasi">
          Aktif/nonaktif per event dan waktu pengingat diatur bersama templatenya di{" "}
          <Link prefetch={false} href="/admin/whatsapp" className="font-semibold underline">halaman WhatsApp</Link>.
        </Alert>
      ) : null}
      {tab === "operasional" ? (
        <Alert tone="info" title="Operasional klinik">
          Jam operasional & kontak diatur di <Link prefetch={false} href="/admin/cms/klinik" className="font-semibold underline">Info klinik</Link>;
          hari libur klinik dan jadwal dokter di <Link prefetch={false} href="/admin/schedules" className="font-semibold underline">Jadwal dokter</Link>.
          Kapasitas tetap 1 pasien per dokter per waktu (dijaga oleh database).
        </Alert>
      ) : null}
    </div>
  );
}
