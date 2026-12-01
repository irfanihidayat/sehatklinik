import type { Metadata } from "next";
import { Phone } from "lucide-react";
import { getSettings } from "@/features/public/queries";
import { ContactInfo } from "@/components/public/contact-info";
import { PageIntro } from "@/components/public/section";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Kontak", description: "Alamat, telepon, dan jam operasional klinik." };

export default async function ContactPage() {
  const { clinic } = await getSettings();
  const hasInfo = [clinic.address, clinic.phone, clinic.whatsapp, clinic.email, clinic.hours].some(Boolean);
  return (
    <>
      <PageIntro title="Kontak" intro="Alamat, telepon, dan jam operasional klinik." />
      <section className="mx-auto max-w-3xl px-4 py-12">
        {hasInfo ? (
          <Card><CardContent><ContactInfo clinic={clinic} /></CardContent></Card>
        ) : (
          <EmptyState icon={Phone} title="Informasi kontak belum diisi" description="Admin dapat mengisi informasi kontak melalui CMS." />
        )}
      </section>
    </>
  );
}
