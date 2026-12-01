"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Check, Clock } from "lucide-react";
import { createBooking } from "@/features/bookings/actions";
import { initialFormState } from "@/features/auth/form-state";
import { allowedPaymentOptions, previewAmount, type PaymentOption } from "@/features/bookings/payment-preview";
import { clinicDateOf, formatAppointment } from "@/features/bookings/time";
import { FormMessage, TextAreaField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { DoctorAvatar } from "@/components/public/doctor-avatar";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PatientProfileForm } from "./patient-profile-form";
import { SlotPicker } from "./slot-picker";

type Doctor = { id: string; full_name: string; specialty: string; photo_path: string | null };
type Service = { id: string; name: string; slug: string; description: string | null; duration_minutes: number; price: number; doctors: Doctor[] };

export type WizardRules = {
  paymentMode: string;
  allowPayAtClinic: boolean;
  depositType: "PERCENTAGE" | "FIXED";
  depositValue: number;
  maxAdvanceDays: number;
  pendingExpiryMinutes: number;
};

export type WizardContext =
  | { kind: "anonymous" }
  | { kind: "not-patient" }
  | { kind: "patient"; profileName: string; patient: { full_name: string; phone: string; patient_code: string } | null };

const STEPS = ["Layanan", "Dokter", "Jadwal", "Data pasien", "Tinjau"] as const;

const OPTION_LABEL: Record<PaymentOption, string> = {
  FULL: "Bayar penuh online",
  DEPOSIT: "Bayar DP online",
  ONSITE: "Bayar di klinik",
};

export function BookingWizard({ services, rules, today, context, initial }: {
  services: Service[];
  rules: WizardRules;
  today: string;
  context: WizardContext;
  initial: { serviceSlug?: string; doctorId?: string; start?: string; date?: string };
}) {
  // Tanpa `layanan`: bila dokter hanya menangani satu layanan, layanan itu dipilih otomatis.
  const doctorServices = initial.doctorId ? services.filter((s) => s.doctors.some((d) => d.id === initial.doctorId)) : [];
  const initService = services.find((s) => s.slug === initial.serviceSlug)
    ?? (!initial.serviceSlug && doctorServices.length === 1 ? doctorServices[0] : null);
  const initDoctor = initService?.doctors.find((d) => d.id === initial.doctorId) ?? null;
  const [serviceId, setServiceId] = useState<string | null>(initService?.id ?? null);
  const [doctorId, setDoctorId] = useState<string | null>(initDoctor?.id ?? null);
  const [start, setStart] = useState<string | null>(initDoctor && initial.start ? initial.start : null);
  const [step, setStep] = useState(initDoctor && initial.start ? 3 : initDoctor ? 2 : initService ? 1 : 0);

  const service = services.find((s) => s.id === serviceId) ?? null;
  const doctor = service?.doctors.find((d) => d.id === doctorId) ?? null;
  const options = allowedPaymentOptions(rules.paymentMode, rules.allowPayAtClinic);
  const [option, setOption] = useState<PaymentOption>(options[0]);
  const [state, action] = useActionState(createBooking, initialFormState);

  const canNext = [Boolean(service), Boolean(doctor), Boolean(start), context.kind === "patient" && Boolean(context.patient)][step] ?? false;
  const resumeUrl = `/booking?${new URLSearchParams({
    ...(service ? { layanan: service.slug } : {}),
    ...(doctor ? { dokter: doctor.id } : {}),
    ...(start ? { mulai: start } : {}),
  })}`;

  return (
    <div className="space-y-6">
      <ol className="grid grid-cols-5 gap-1 sm:gap-2" aria-label="Langkah booking">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined} className="flex flex-col items-center gap-1 text-center">
            <span className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full border text-sm font-semibold",
              i < step ? "border-primary bg-primary text-white" : i === step ? "border-primary text-primary" : "border-border text-muted",
            )}>
              {i < step ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
            </span>
            <span className={cn("text-[11px] leading-tight sm:text-xs", i === step ? "font-semibold" : "text-muted")}>{label}</span>
          </li>
        ))}
      </ol>

      <Card>
        <CardContent className="space-y-4">
          {step === 0 ? (
            <fieldset className="space-y-3">
              <legend className="mb-2 text-lg font-semibold">Pilih layanan</legend>
              {services.length === 0 ? <p className="text-sm text-muted">Belum ada layanan yang dapat dibooking.</p> : null}
              {services.map((s) => (
                <label key={s.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-4 has-[:checked]:border-primary has-[:checked]:bg-mint">
                  <input type="radio" name="service" className="mt-1 h-4 w-4 accent-[var(--primary)]" checked={serviceId === s.id}
                    onChange={() => {
                      setServiceId(s.id);
                      // Pertahankan dokter dari tautan "Booking Dokter" bila menangani layanan ini.
                      setDoctorId(s.doctors.some((d) => d.id === initial.doctorId) ? initial.doctorId ?? null : null);
                      setStart(null);
                    }} />
                  <span className="flex-1">
                    <span className="block font-semibold">{s.name}</span>
                    {s.description ? <span className="block text-sm text-muted line-clamp-2">{s.description}</span> : null}
                    <span className="mt-1 flex gap-4 text-sm">
                      <span className="flex items-center gap-1 text-muted"><Clock className="h-4 w-4" aria-hidden />{s.duration_minutes} menit</span>
                      <span className="font-semibold text-primary-deep">{formatRupiah(s.price)}</span>
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
          ) : null}

          {step === 1 && service ? (
            <fieldset className="space-y-3">
              <legend className="mb-2 text-lg font-semibold">Pilih dokter</legend>
              {service.doctors.map((d) => (
                <label key={d.id} className="flex cursor-pointer items-center gap-3 rounded-xl border border-border p-3 has-[:checked]:border-primary has-[:checked]:bg-mint">
                  <input type="radio" name="doctor" className="h-4 w-4 accent-[var(--primary)]" checked={doctorId === d.id}
                    onChange={() => { setDoctorId(d.id); setStart(null); }} />
                  <DoctorAvatar name={d.full_name} photoPath={d.photo_path} className="h-12 w-12 shrink-0" sizes="48px" />
                  <span>
                    <span className="block font-semibold">{d.full_name}</span>
                    <span className="block text-sm text-muted">{d.specialty}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          ) : null}

          {step === 2 && service && doctor ? (
            <div className="space-y-2">
              <h2 className="text-lg font-semibold">Pilih tanggal & jam</h2>
              <p className="text-sm text-muted">Semua waktu dalam WIB (Asia/Jakarta). Durasi layanan {service.duration_minutes} menit.</p>
              <SlotPicker
                doctorId={doctor.id}
                serviceId={service.id}
                today={today}
                days={Math.min(rules.maxAdvanceDays + 1, 14)}
                value={start}
                onChange={setStart}
                initialDate={start ? clinicDateOf(start) : initial.date}
              />
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Data pasien</h2>
              {context.kind === "anonymous" ? (
                <div className="space-y-3">
                  <p className="text-sm text-muted">Masuk atau daftar akun pasien untuk melanjutkan. Pilihan Anda akan dipertahankan.</p>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Link href={`/masuk?next=${encodeURIComponent(resumeUrl)}`} className={buttonVariants()}>Masuk</Link>
                    <Link href={`/daftar?next=${encodeURIComponent(resumeUrl)}`} className={buttonVariants({ variant: "outline" })}>Daftar akun pasien</Link>
                  </div>
                </div>
              ) : context.kind === "not-patient" ? (
                <Alert tone="warning">Akun staf tidak dapat membuat booking melalui halaman ini.</Alert>
              ) : context.patient ? (
                <dl className="grid gap-3 rounded-xl bg-mint/60 p-4 text-sm sm:grid-cols-3">
                  <div><dt className="text-muted">Nama</dt><dd className="font-semibold">{context.patient.full_name}</dd></div>
                  <div><dt className="text-muted">WhatsApp</dt><dd className="font-semibold">{context.patient.phone}</dd></div>
                  <div><dt className="text-muted">No. pasien</dt><dd className="font-semibold">{context.patient.patient_code}</dd></div>
                </dl>
              ) : (
                <>
                  <p className="text-sm text-muted">Lengkapi data minimum pasien sekali saja.</p>
                  <PatientProfileForm defaultName={context.profileName} />
                </>
              )}
            </div>
          ) : null}

          {step === 4 && service && doctor && start ? (
            <form action={action} className="space-y-5">
              <h2 className="text-lg font-semibold">Tinjau booking</h2>
              <FormMessage state={state} />
              <dl className="divide-y divide-border rounded-xl border border-border text-sm">
                {[
                  ["Layanan", `${service.name} (${service.duration_minutes} menit)`],
                  ["Dokter", doctor.full_name],
                  ["Waktu", formatAppointment(start)],
                  ["Tarif", formatRupiah(service.price)],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 p-3"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>
                ))}
              </dl>

              <input type="hidden" name="serviceId" value={service.id} />
              <input type="hidden" name="doctorId" value={doctor.id} />
              <input type="hidden" name="start" value={start} />

              {service.price > 0 ? (
                <fieldset className="space-y-2">
                  <legend className="mb-1 text-sm font-medium">Pembayaran</legend>
                  {options.map((o) => (
                    <label key={o} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-mint">
                      <span className="flex items-center gap-2">
                        <input type="radio" name="paymentOption" value={o} checked={option === o} onChange={() => setOption(o)} className="h-4 w-4 accent-[var(--primary)]" />
                        {OPTION_LABEL[o]}
                      </span>
                      <span className="font-semibold">{formatRupiah(previewAmount(o, service.price, rules))}</span>
                    </label>
                  ))}
                  {option !== "ONSITE" ? (
                    <p className="text-xs text-muted">
                      Booking menunggu pembayaran dan otomatis kedaluwarsa bila tidak dibayar dalam {rules.pendingExpiryMinutes} menit.
                      Nominal akhir dihitung oleh sistem saat booking dibuat.
                    </p>
                  ) : null}
                </fieldset>
              ) : (
                <input type="hidden" name="paymentOption" value="ONSITE" />
              )}

              <TextAreaField name="notes" label="Catatan untuk klinik (opsional)" state={state} maxLength={500}
                hint="Catatan operasional singkat. Jangan menuliskan riwayat atau keluhan medis rinci." />
              <SubmitButton className="w-full sm:w-auto" pendingText="Membuat booking…">Konfirmasi booking</SubmitButton>
            </form>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex justify-between gap-3">
        <Button variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Kembali</Button>
        {step < 4 ? <Button onClick={() => setStep((s) => s + 1)} disabled={!canNext}>Lanjut</Button> : null}
      </div>
    </div>
  );
}
