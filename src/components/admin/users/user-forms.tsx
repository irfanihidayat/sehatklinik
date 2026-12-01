"use client";

import { useActionState } from "react";
import { changeUserRole, createStaffUser } from "@/features/users/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormMessage, SelectField, TextField } from "@/components/forms/fields";
import { SubmitButton } from "@/components/forms/submit-button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/form";

export function CreateStaffForm() {
  const [state, action] = useActionState(createStaffUser, initialFormState);
  return (
    <Card>
      <CardContent>
        <form action={action} className="space-y-3">
          <p className="font-semibold">Tambah akun staf</p>
          <FormMessage state={state} />
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_180px_auto] sm:items-end">
            <TextField name="fullName" label="Nama" state={state} required maxLength={120} />
            <TextField name="email" label="Email" type="email" state={state} required />
            <SelectField name="role" label="Role" state={state} defaultValue="RECEPTIONIST">
              <option value="RECEPTIONIST">Resepsionis</option>
              <option value="DOCTOR">Dokter</option>
              <option value="ADMIN">Admin</option>
            </SelectField>
            <SubmitButton>Buat akun</SubmitButton>
          </div>
          <p className="text-xs text-muted">Kata sandi sementara ditampilkan sekali. Minta pengguna menggantinya melalui “Lupa kata sandi”.</p>
        </form>
      </CardContent>
    </Card>
  );
}

const LABEL = { ADMIN: "Admin", RECEPTIONIST: "Resepsionis", DOCTOR: "Dokter", PATIENT: "Pasien" } as const;

export function RoleSelect({ userId, role }: { userId: string; role: keyof typeof LABEL }) {
  const [state, action] = useActionState(changeUserRole, initialFormState);
  return (
    <form action={action} className="space-y-1">
      <input type="hidden" name="userId" value={userId} />
      <div className="flex gap-1">
        <Select name="role" defaultValue={role} aria-label="Role" className="h-9 w-36">
          {Object.entries(LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        <SubmitButton size="sm" variant="outline">Ubah</SubmitButton>
      </div>
      {state.status !== "idle" ? <FormMessage state={state} /> : null}
    </form>
  );
}
