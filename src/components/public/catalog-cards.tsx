import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { formatRupiah } from "@/lib/format";
import { DoctorAvatar } from "./doctor-avatar";

export function ServiceCard({ service }: {
  service: { name: string; slug: string; description: string | null; duration_minutes: number; price: number };
}) {
  return (
    <Card className="flex flex-col transition-shadow hover:shadow-md">
      <CardContent className="flex flex-1 flex-col gap-3">
        <h3 className="text-lg font-semibold">{service.name}</h3>
        {service.description ? <p className="line-clamp-3 text-sm text-muted">{service.description}</p> : null}
        <div className="mt-auto flex items-center justify-between pt-2 text-sm">
          <span className="flex items-center gap-1.5 text-muted">
            <Clock className="h-4 w-4" aria-hidden /> {service.duration_minutes} menit
          </span>
          <span className="font-semibold text-primary-deep">{formatRupiah(service.price)}</span>
        </div>
        <Link href={`/layanan/${service.slug}`} className="flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
          Lihat detail <ArrowRight className="h-4 w-4" aria-hidden />
          <span className="sr-only">{service.name}</span>
        </Link>
      </CardContent>
    </Card>
  );
}

export function DoctorCard({ doctor }: {
  doctor: { id: string; full_name: string; specialty: string; photo_path: string | null };
}) {
  return (
    <Link href={`/dokter/${doctor.id}`} className="group block rounded-[var(--radius-card)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Card className="h-full overflow-hidden transition-shadow group-hover:shadow-md">
        <DoctorAvatar name={doctor.full_name} photoPath={doctor.photo_path} className="aspect-square rounded-none" sizes="(min-width: 1024px) 25vw, 50vw" />
        <CardContent className="space-y-1">
          <p className="font-semibold group-hover:text-primary">{doctor.full_name}</p>
          <p className="text-sm text-muted">{doctor.specialty}</p>
        </CardContent>
      </Card>
    </Link>
  );
}
