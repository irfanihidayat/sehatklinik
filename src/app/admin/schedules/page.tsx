import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { CalendarDays } from "lucide-react";
import { listClinicExceptions, listDoctors } from "@/features/catalog/admin-queries";
import { todayInClinic } from "@/features/schedules/logic";
import { ExceptionManager } from "@/components/admin/catalog/exception-manager";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Jadwal dokter" };

export default async function SchedulesPage() {
  await connection(); // "hari ini" dihitung per request
  const today = todayInClinic();
  const [doctors, clinicExceptions] = await Promise.all([listDoctors(), listClinicExceptions(today)]);
  return (
    <div className="space-y-6">
      <PageHeader title="Jadwal dokter" description="Semua jam dalam WIB (Asia/Jakarta)." />
      {doctors.length === 0 ? (
        <EmptyState icon={CalendarDays} title="Belum ada dokter" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {doctors.map((d) => (
            <Link prefetch={false} key={d.id} href={`/admin/schedules/${d.id}`} className="group rounded-[var(--radius-card)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Card className="h-full transition-shadow group-hover:shadow-md">
                <CardContent className="space-y-2">
                  <p className="font-semibold group-hover:text-primary">{d.full_name}</p>
                  <p className="text-sm text-muted">{d.specialty}</p>
                  <div className="flex gap-2">
                    {d.scheduleCount === 0 ? <Badge tone="warning">Belum ada jadwal</Badge> : <Badge tone="success">{d.scheduleCount} blok jadwal</Badge>}
                    {!d.is_active ? <Badge>Nonaktif</Badge> : null}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
      <ExceptionManager doctorId={null} exceptions={clinicExceptions} today={today} title="Libur klinik (berlaku untuk semua dokter)" />
    </div>
  );
}
