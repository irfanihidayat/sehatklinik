import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import type { ClinicProfile } from "@/features/cms/settings";

/** Nomor WA → tautan wa.me (hanya digit). */
function waLink(n: string) {
  const digits = n.replace(/\D/g, "").replace(/^0/, "62");
  return digits ? `https://wa.me/${digits}` : null;
}

export function ContactInfo({ clinic }: { clinic: ClinicProfile }) {
  const wa = clinic.whatsapp ? waLink(clinic.whatsapp) : null;
  const rows = [
    clinic.address && { icon: MapPin, label: "Alamat", value: clinic.address },
    clinic.phone && { icon: Phone, label: "Telepon", value: clinic.phone, href: `tel:${clinic.phone.replace(/[^\d+]/g, "")}` },
    clinic.whatsapp && wa && { icon: MessageCircle, label: "WhatsApp", value: clinic.whatsapp, href: wa },
    clinic.email && { icon: Mail, label: "Email", value: clinic.email, href: `mailto:${clinic.email}` },
    clinic.hours && { icon: Clock, label: "Jam operasional", value: clinic.hours },
  ].filter(Boolean) as { icon: typeof MapPin; label: string; value: string; href?: string }[];

  if (rows.length === 0) return null;
  return (
    <dl className="space-y-4">
      {rows.map(({ icon: Icon, label, value, href }) => (
        <div key={label} className="flex gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mint text-primary">
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="whitespace-pre-line font-medium">
              {href ? <a href={href} className="hover:text-primary hover:underline" rel="noopener noreferrer" target={href.startsWith("http") ? "_blank" : undefined}>{value}</a> : value}
            </dd>
          </div>
        </div>
      ))}
    </dl>
  );
}
