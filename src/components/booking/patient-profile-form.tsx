"use client";

import { useActionState } from "react";
import { completePatientProfile } from "@/features/bookings/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormMessage, SelectField, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { useI18n } from "@/i18n/client";

/** Data minimum pasien (PRD §6 langkah 5). Tidak ada data medis. */
export function PatientProfileForm({ defaultName }: { defaultName: string }) {
  const [state, action] = useActionState(completePatientProfile, initialFormState);
  const { t } = useI18n();
  const p = t.booking.profile;
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <div className="grid gap-4">
        <TextField name="fullName" label={p.fullName} state={state} defaultValue={defaultName} required maxLength={120} />
        <TextField name="phone" label={t.auth.whatsapp} type="tel" inputMode="tel" state={state} required hint={p.phoneHint} />
        <TextField name="dateOfBirth" label={p.dob} type="date" state={state} />
        <SelectField name="gender" label={p.gender} state={state} defaultValue="">
          <option value="">—</option>
          <option value="L">{p.male}</option>
          <option value="P">{p.female}</option>
        </SelectField>
      </div>
      <SubmitButton>{p.save}</SubmitButton>
    </form>
  );
}
