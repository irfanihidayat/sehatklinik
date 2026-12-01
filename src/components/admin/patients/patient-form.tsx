"use client";

import { useActionState } from "react";
import { savePatient } from "@/features/patients/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormMessage, SelectField, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Card, CardContent } from "@/components/ui/card";

type Patient = { id: string; full_name: string; phone: string; email: string | null; date_of_birth: string | null; gender: string | null };

export function PatientForm({ patient }: { patient?: Patient }) {
  const [state, action] = useActionState(savePatient, initialFormState);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      {patient ? <input type="hidden" name="id" value={patient.id} /> : null}
      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <TextField name="fullName" label="Nama lengkap" state={state} defaultValue={patient?.full_name} required maxLength={120} />
          <TextField name="phone" label="Nomor WhatsApp" type="tel" state={state} defaultValue={patient?.phone} required hint="Dipakai untuk notifikasi." />
          <TextField name="email" label="Email (opsional)" type="email" state={state} defaultValue={patient?.email ?? ""} />
          <TextField name="dateOfBirth" label="Tanggal lahir (opsional)" type="date" state={state} defaultValue={patient?.date_of_birth ?? ""} />
          <SelectField name="gender" label="Jenis kelamin (opsional)" state={state} defaultValue={patient?.gender ?? ""}>
            <option value="">—</option><option value="L">Laki-laki</option><option value="P">Perempuan</option>
          </SelectField>
        </CardContent>
      </Card>
      <p className="text-xs text-muted">Hanya data operasional. Jangan menyimpan diagnosis atau riwayat medis.</p>
      <SubmitButton>{patient ? "Simpan perubahan" : "Daftarkan pasien"}</SubmitButton>
    </form>
  );
}
