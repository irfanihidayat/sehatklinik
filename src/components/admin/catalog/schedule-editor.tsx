"use client";

import { useActionState, useState } from "react";
import { addSchedule, deleteSchedule, setScheduleActive } from "@/features/schedules/actions";
import { initialFormState, type FormState } from "@/features/auth/form-state";
import { ActionButton } from "@/components/forms/confirm-action";
import { FormMessage, SelectField, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { DAY_NAMES, formatTime } from "@/lib/format";

type Block = {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slot_interval_minutes: number;
  is_active: boolean;
  effective_from: string | null;
  effective_until: string | null;
};

// Senin dulu, Minggu terakhir (kebiasaan jadwal klinik di Indonesia).
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function period(b: Block) {
  if (!b.effective_from && !b.effective_until) return null;
  return `${b.effective_from ?? "…"} s/d ${b.effective_until ?? "…"}`;
}

export function ScheduleEditor({ doctorId, schedules, minServiceDuration }: {
  doctorId: string;
  schedules: Block[];
  minServiceDuration: number | null;
}) {
  const [formKey, setFormKey] = useState(0);
  const [state, action] = useActionState(async (prev: FormState, fd: FormData) => {
    const r = await addSchedule(prev, fd);
    if (r.status === "success") setFormKey((k) => k + 1);
    return r;
  }, initialFormState);

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4">
          <p className="font-semibold">Jadwal mingguan</p>
          {schedules.length === 0 ? <p className="text-sm text-muted">Belum ada jadwal. Dokter tidak dapat dibooking sampai jadwal ditambahkan.</p> : null}
          <div className="divide-y divide-border">
            {DAY_ORDER.filter((d) => schedules.some((s) => s.day_of_week === d)).map((d) => (
              <div key={d} className="grid gap-2 py-3 sm:grid-cols-[100px_1fr]">
                <p className="font-medium">{DAY_NAMES[d]}</p>
                <ul className="space-y-2">
                  {schedules.filter((s) => s.day_of_week === d).map((s) => {
                    const p = period(s);
                    const tooShort = minServiceDuration !== null && s.slot_interval_minutes < minServiceDuration;
                    return (
                      <li key={s.id} className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-semibold">{formatTime(s.start_time)}–{formatTime(s.end_time)} WIB</span>
                        <span className="text-muted">slot {s.slot_interval_minutes} mnt</span>
                        {p ? <Badge tone="info">{p}</Badge> : null}
                        {!s.is_active ? <Badge>Nonaktif</Badge> : null}
                        {tooShort ? <Badge tone="warning" title="Interval lebih pendek dari durasi layanan terpendek; satu booking akan memakai beberapa slot.">interval &lt; durasi layanan</Badge> : null}
                        <span className="ml-auto flex gap-2">
                          <ActionButton action={setScheduleActive} fields={{ id: s.id, isActive: String(!s.is_active) }}>
                            {s.is_active ? "Nonaktifkan" : "Aktifkan"}
                          </ActionButton>
                          <ActionButton
                            action={deleteSchedule}
                            fields={{ id: s.id }}
                            variant="danger"
                            confirm={{ title: "Hapus jadwal?", description: `${DAY_NAMES[s.day_of_week]} ${formatTime(s.start_time)}–${formatTime(s.end_time)}. Booking yang sudah ada tidak berubah.`, confirmLabel: "Hapus" }}
                          >
                            Hapus
                          </ActionButton>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <form key={formKey} action={action} className="space-y-4">
            <p className="font-semibold">Tambah jadwal</p>
            <FormMessage state={state} />
            <input type="hidden" name="doctorId" value={doctorId} />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <SelectField name="dayOfWeek" label="Hari" state={state} defaultValue="1">
                {DAY_ORDER.map((d) => <option key={d} value={d}>{DAY_NAMES[d]}</option>)}
              </SelectField>
              <TextField name="startTime" label="Jam mulai (WIB)" type="time" state={state} defaultValue="08:00" required />
              <TextField name="endTime" label="Jam selesai (WIB)" type="time" state={state} defaultValue="12:00" required />
              <TextField name="slotIntervalMinutes" label="Interval slot (menit)" type="number" min={5} max={240} state={state} defaultValue="30" required />
              <TextField name="effectiveFrom" label="Berlaku mulai (opsional)" type="date" state={state} />
              <TextField name="effectiveUntil" label="Berlaku sampai (opsional)" type="date" state={state} />
            </div>
            <p className="text-xs text-muted">Untuk jam istirahat, buat dua blok terpisah (mis. 08.00–12.00 dan 13.00–16.00).</p>
            <div className="flex justify-end"><SubmitButton>Tambah jadwal</SubmitButton></div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
