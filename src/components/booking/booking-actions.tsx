"use client";

import { useActionState, useRef, useState } from "react";
import { cancelBooking, rescheduleBooking, transitionBooking } from "@/features/bookings/actions";
import { initialFormState } from "@/features/auth/form-state";
import type { Transition } from "@/features/bookings/permissions";
import { clinicDateOf, formatAppointment } from "@/features/bookings/time";
import { FormMessage } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Label, Textarea } from "@/components/ui/form";
import { SlotPicker } from "./slot-picker";

const TRANSITION_LABEL: Record<Transition, string> = {
  CHECKED_IN: "Check-in pasien",
  IN_PROGRESS: "Mulai layanan",
  COMPLETED: "Tandai selesai",
  NO_SHOW: "Tandai tidak hadir",
};

export function BookingActions({ booking, canCancel, canReschedule, transitions, today, maxAdvanceDays, cancelNote }: {
  booking: { id: string; doctorId: string; serviceId: string; start: string };
  canCancel: boolean;
  canReschedule: boolean;
  transitions: Transition[];
  today: string;
  maxAdvanceDays: number;
  cancelNote?: string;
}) {
  const [cancelState, cancelAction] = useActionState(cancelBooking, initialFormState);
  const [rescState, rescAction] = useActionState(rescheduleBooking, initialFormState);
  const [trState, trAction] = useActionState(transitionBooking, initialFormState);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [rescOpen, setRescOpen] = useState(false);
  const [newStart, setNewStart] = useState<string | null>(null);
  const cancelForm = useRef<HTMLFormElement>(null);

  if (!canCancel && !canReschedule && transitions.length === 0) {
    return [cancelState, rescState, trState].some((s) => s.status !== "idle") ? (
      <div className="space-y-2">
        <FormMessage state={cancelState} /><FormMessage state={rescState} /><FormMessage state={trState} />
      </div>
    ) : null;
  }

  return (
    <Card>
      <CardContent className="space-y-4">
        <p className="font-semibold">Tindakan</p>
        <FormMessage state={trState} />
        <FormMessage state={cancelState} />
        <FormMessage state={rescState} />

        {transitions.length ? (
          <div className="flex flex-wrap gap-2">
            {transitions.map((t) => (
              <form key={t} action={trAction}>
                <input type="hidden" name="bookingId" value={booking.id} />
                <input type="hidden" name="to" value={t} />
                <SubmitButton variant={t === "NO_SHOW" ? "outline" : "primary"} pendingText="Memproses…">{TRANSITION_LABEL[t]}</SubmitButton>
              </form>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {canReschedule ? <Button variant="outline" onClick={() => { setRescOpen((v) => !v); setNewStart(null); }}>{rescOpen ? "Tutup penjadwalan ulang" : "Jadwalkan ulang"}</Button> : null}
          {canCancel ? <Button variant="danger" onClick={() => setCancelOpen(true)}>Batalkan booking</Button> : null}
        </div>

        {rescOpen ? (
          <form action={rescAction} className="space-y-4 rounded-xl border border-border p-4">
            <p className="text-sm text-muted">Pilih jadwal baru dengan dokter dan layanan yang sama. Jadwal saat ini: {formatAppointment(booking.start)}.</p>
            <SlotPicker
              doctorId={booking.doctorId}
              serviceId={booking.serviceId}
              today={today}
              days={Math.min(maxAdvanceDays + 1, 14)}
              value={newStart}
              onChange={setNewStart}
              initialDate={clinicDateOf(booking.start) >= today ? clinicDateOf(booking.start) : undefined}
            />
            <input type="hidden" name="bookingId" value={booking.id} />
            <input type="hidden" name="start" value={newStart ?? ""} />
            <SubmitButton disabled={!newStart} pendingText="Menyimpan…">
              {newStart ? `Pindahkan ke ${formatAppointment(newStart)}` : "Pilih slot terlebih dahulu"}
            </SubmitButton>
          </form>
        ) : null}

        <form ref={cancelForm} action={cancelAction}>
          <input type="hidden" name="bookingId" value={booking.id} />
          <Dialog
            open={cancelOpen}
            onClose={() => setCancelOpen(false)}
            title="Batalkan booking?"
            description={cancelNote ?? "Booking yang dibatalkan tidak dapat diaktifkan kembali."}
            footer={
              <>
                <Button variant="outline" onClick={() => setCancelOpen(false)}>Kembali</Button>
                <Button variant="danger" onClick={() => { setCancelOpen(false); cancelForm.current?.requestSubmit(); }}>Ya, batalkan</Button>
              </>
            }
          >
            <div className="space-y-1.5">
              <Label htmlFor="cancel-reason">Alasan (opsional)</Label>
              <Textarea id="cancel-reason" name="reason" maxLength={500} />
            </div>
          </Dialog>
        </form>
      </CardContent>
    </Card>
  );
}
