import Link from "next/link";
import { CalendarCheck, CreditCard, MessageCircle, Stethoscope } from "lucide-react";
import { PublicShell } from "@/components/layout/public-shell";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

const steps = [
  { icon: Stethoscope, title: "Pilih layanan & dokter", text: "Lihat layanan dan dokter yang tersedia." },
  { icon: CalendarCheck, title: "Pilih jadwal", text: "Pilih slot waktu yang masih kosong." },
  { icon: CreditCard, title: "Bayar sesuai kebijakan", text: "Pembayaran online atau di klinik." },
  { icon: MessageCircle, title: "Terima notifikasi", text: "Konfirmasi & pengingat via WhatsApp." },
];

export default function HomePage() {
  return (
    <PublicShell>
      <section className="bg-gradient-to-b from-mint to-background">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div className="space-y-6">
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-foreground md:text-5xl">
              Booking janji temu klinik, <span className="text-primary">lebih mudah.</span>
            </h1>
            <p className="max-w-lg text-lg text-muted">
              Pilih layanan, dokter, dan jadwal yang sesuai — tanpa antre telepon.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button size="lg" disabled aria-describedby="booking-note">Booking Sekarang</Button>
              <Link href="/layanan" className={buttonVariants({ variant: "outline", size: "lg" })}>Lihat Layanan</Link>
            </div>
            <p id="booking-note" className="text-sm text-muted">Booking online belum dibuka.</p>
          </div>
          <div aria-hidden className="hidden aspect-[4/3] items-center justify-center rounded-[2rem] bg-primary/10 md:flex">
            <Stethoscope className="h-32 w-32 text-primary/40" />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-6 px-4 py-16">
        <h2 className="text-2xl font-bold tracking-tight">Cara booking</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <Card key={title}>
              <CardContent className="space-y-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-mint text-primary">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <p className="font-semibold">{i + 1}. {title}</p>
                <p className="text-sm text-muted">{text}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 pb-16 md:grid-cols-2">
        <div className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight">Layanan unggulan</h2>
          <EmptyState title="Belum ada layanan" description="Layanan akan tampil setelah ditambahkan admin." />
        </div>
        <div className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight">Dokter kami</h2>
          <EmptyState title="Belum ada dokter" description="Profil dokter akan tampil setelah ditambahkan admin." />
        </div>
      </section>
    </PublicShell>
  );
}
