"use client";

import { useActionState } from "react";
import { completePatientProfile } from "@/features/bookings/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormMessage, SelectField, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";

/** Data minimum pasien (PRD §6 langkah 5). Tidak ada data medis. */
export function PatientProfileForm({ defaultName }: { defaultName: string }) {
  const [state, action] = useActionState(completePatientProfile, initialFormState);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="fullName" label="Nama lengkap (sesuai identitas)" state={state} defaultValue={defaultName} required maxLength={120} />
        <TextField name="phone" label="Nomor WhatsApp" type="tel" inputMode="tel" state={state} required hint="Untuk konfirmasi & pengingat. Contoh: 081234567890" />
        <TextField name="dateOfBirth" label="Tanggal lahir (opsional)" type="date" state={state} />
        <SelectField name="gender" label="Jenis kelamin (opsional)" state={state} defaultValue="">
          <option value="">—</option>
          <option value="L">Laki-laki</option>
          <option value="P">Perempuan</option>
        </SelectField>
      </div>
      <SubmitButton>Simpan data pasien</SubmitButton>
    </form>
  );
}
