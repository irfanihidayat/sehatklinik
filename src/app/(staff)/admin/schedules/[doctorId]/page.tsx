import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getDoctor, getDoctorSchedule, listServiceOptions } from "@/features/catalog/admin-queries";
import { idSchema } from "@/features/catalog/schemas";
import { todayInClinic } from "@/features/schedules/logic";
import { BackLink } from "@/components/admin/back-link";
import { ExceptionManager } from "@/components/admin/catalog/exception-manager";
import { ScheduleEditor } from "@/components/admin/catalog/schedule-editor";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Jadwal dokter" };

export default async function DoctorSchedulePage({ params }: PageProps<"/admin/schedules/[doctorId]">) {
  const { doctorId } = await params;
  if (!idSchema.safeParse(doctorId).success) notFound();
  await connection(); // "hari ini" dihitung per request
  const today = todayInClinic();
  const [data, doctor, services] = await Promise.all([getDoctorSchedule(doctorId, today), getDoctor(doctorId), listServiceOptions()]);
  if (!data || !doctor) notFound();

  const assigned = new Set(doctor.doctor_services.map((s) => s.service_id));
  const durations = services.filter((s) => assigned.has(s.id) && s.is_active).map((s) => s.duration_minutes);

  return (
    <div className="space-y-6">
      <BackLink href="/admin/schedules" label="Jadwal dokter" />
      <PageHeader title={data.doctor.full_name} description={`${data.doctor.specialty} · semua jam dalam WIB`} />
      {!data.doctor.is_active ? <Alert tone="warning">Dokter ini nonaktif; jadwal tidak dipakai untuk booking.</Alert> : null}
      {durations.length === 0 ? (
        <Alert tone="warning">
          Dokter belum menangani layanan aktif apa pun. <Link prefetch={false} href={`/admin/doctors/${doctorId}`} className="font-semibold underline">Atur layanan</Link>.
        </Alert>
      ) : null}
      <ScheduleEditor doctorId={doctorId} schedules={data.schedules} minServiceDuration={durations.length ? Math.min(...durations) : null} />
      <ExceptionManager doctorId={doctorId} exceptions={data.exceptions} today={today} title="Libur & perubahan jadwal" />
    </div>
  );
}
