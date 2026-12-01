"use client";

import { useActionState, useState } from "react";
import { addException, deleteException } from "@/features/schedules/actions";
import { initialFormState, type FormState } from "@/features/auth/form-state";
import { ActionButton } from "@/components/forms/confirm-action";
import { FormMessage, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatTime } from "@/lib/format";

type Exception = {
  id: string;
  exception_date: string;
  start_time: string | null;
  end_time: string | null;
  is_closed: boolean;
  reason: string | null;
};

const KINDS = [
  { value: "CLOSED_ALL_DAY", label: "Libur sepanjang hari" },
  { value: "CLOSED_HOURS", label: "Tutup pada jam tertentu" },
  { value: "SPECIAL_HOURS", label: "Jam praktik khusus (menggantikan jadwal mingguan)" },
] as const;

function describe(e: Exception) {
  if (e.is_closed && !e.start_time) return { label: "Libur", tone: "danger" as const };
  const range = `${formatTime(e.start_time!)}–${formatTime(e.end_time!)}`;
  return e.is_closed ? { label: `Tutup ${range}`, tone: "warning" as const } : { label: `Jam khusus ${range}`, tone: "info" as const };
}

const dateLabel = (d: string) =>
  new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

export function ExceptionManager({ doctorId, exceptions, today, title }: {
  doctorId: string | null;
  exceptions: Exception[];
  today: string;
  title: string;
}) {
  const [kind, setKind] = useState<(typeof KINDS)[number]["value"]>("CLOSED_ALL_DAY");
  const [formKey, setFormKey] = useState(0);
  const [lastSuccess, setLastSuccess] = useState<FormState>(initialFormState);
  const [state, action] = useActionState(async (prev: FormState, fd: FormData) => {
    const r = await addException(prev, fd);
    if (r.status === "success") {
      setLastSuccess(r);
      setFormKey((k) => k + 1);
      setKind("CLOSED_ALL_DAY");
    }
    return r;
  }, initialFormState);

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4">
          <p className="font-semibold">{title}</p>
          {exceptions.length === 0 ? <p className="text-sm text-muted">Tidak ada pengecualian mendatang.</p> : null}
          <ul className="divide-y divide-border">
            {exceptions.map((e) => {
              const d = describe(e);
              return (
                <li key={e.id} className="flex flex-wrap items-center gap-2 py-3 text-sm">
                  <span className="font-medium">{dateLabel(e.exception_date)}</span>
                  <Badge tone={d.tone}>{d.label}</Badge>
                  {e.reason ? <span className="text-muted">{e.reason}</span> : null}
                  <span className="ml-auto">
                    <ActionButton action={deleteException} fields={{ id: e.id }} variant="danger" confirm={{ title: "Hapus pengecualian?", description: `${dateLabel(e.exception_date)} — ${d.label}`, confirmLabel: "Hapus" }}>
                      Hapus
                    </ActionButton>
                  </span>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4">
          <p className="font-semibold">Tambah pengecualian</p>
          {state.status === "error" ? <FormMessage state={state} /> : <FormMessage state={lastSuccess} />}
          <form key={formKey} action={action} className="space-y-4">
            {doctorId ? <input type="hidden" name="doctorId" value={doctorId} /> : null}
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Jenis</legend>
              {KINDS.map((k) => (
                <label key={k.value} className="flex items-center gap-2 text-sm">
                  <input type="radio" name="kind" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} className="h-4 w-4 accent-[var(--primary)]" />
                  {k.label}
                </label>
              ))}
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-3">
              <TextField name="date" label="Tanggal" type="date" min={today} state={state} required />
              {kind !== "CLOSED_ALL_DAY" ? (
                <>
                  <TextField name="startTime" label="Jam mulai (WIB)" type="time" state={state} required />
                  <TextField name="endTime" label="Jam selesai (WIB)" type="time" state={state} required />
                </>
              ) : null}
            </div>
            <TextField name="reason" label="Keterangan (opsional)" state={state} maxLength={500} placeholder="Mis. cuti, libur nasional" />
            <div className="flex justify-end"><SubmitButton>Simpan pengecualian</SubmitButton></div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
