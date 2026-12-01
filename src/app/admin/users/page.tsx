import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { listUsers } from "@/features/users/queries";
import { setUserActive } from "@/features/users/actions";
import { CreateStaffForm, RoleSelect } from "@/components/admin/users/user-forms";
import { ActionButton } from "@/components/forms/confirm-action";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Pengguna" };

const FILTERS = [["", "Semua"], ["ADMIN", "Admin"], ["RECEPTIONIST", "Resepsionis"], ["DOCTOR", "Dokter"], ["PATIENT", "Pasien"]] as const;

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  await connection();
  const sp = await searchParams;
  const role = FILTERS.some(([v]) => v && v === sp.role) ? String(sp.role) : undefined;
  const page = Math.max(1, Number.parseInt(String(sp.hal ?? "1"), 10) || 1);
  const { rows, hasMore } = await listUsers(page, role);

  return (
    <div className="space-y-6">
      <PageHeader title="Pengguna & role" description="Role diverifikasi di server untuk setiap aksi; menyembunyikan menu bukan otorisasi." />
      <CreateStaffForm />
      <nav aria-label="Filter role" className="flex flex-wrap gap-1">
        {FILTERS.map(([v, l]) => (
          <Link key={l} href={v ? `/admin/users?role=${v}` : "/admin/users"} className={buttonVariants({ size: "sm", variant: (role ?? "") === v ? "secondary" : "ghost" })}>{l}</Link>
        ))}
      </nav>
      <Table>
        <THead><TR><TH>Pengguna</TH><TH>Role</TH><TH>Status</TH><TH>Login terakhir</TH><TH><span className="sr-only">Aksi</span></TH></TR></THead>
        <TBody>
          {rows.map((u) => (
            <TR key={u.id}>
              <TD>{u.fullName || "—"}{u.isMe ? <Badge tone="info" className="ml-1">Anda</Badge> : null}<span className="block text-xs text-muted">{u.email}</span></TD>
              <TD>{u.isMe ? <span className="text-sm">{u.role}</span> : <RoleSelect userId={u.id} role={u.role} />}</TD>
              <TD><Badge tone={u.isActive ? "success" : "neutral"}>{u.isActive ? "Aktif" : "Nonaktif"}</Badge></TD>
              <TD className="whitespace-nowrap text-xs text-muted">{u.lastSignIn ? formatDateTime(u.lastSignIn) : "—"}</TD>
              <TD>
                {!u.isMe ? (
                  <ActionButton
                    action={setUserActive}
                    fields={{ userId: u.id, active: String(!u.isActive) }}
                    variant={u.isActive ? "danger" : "outline"}
                    showSuccess
                    confirm={u.isActive ? { title: "Nonaktifkan akun?", description: `${u.email} tidak akan dapat masuk sampai diaktifkan kembali.`, confirmLabel: "Nonaktifkan" } : undefined}
                  >
                    {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                  </ActionButton>
                ) : null}
              </TD>
            </TR>
          ))}
        </TBody>
      </Table>
      <nav aria-label="Halaman" className="flex justify-end gap-2">
        {page > 1 ? <Link href={`/admin/users?${new URLSearchParams({ ...(role ? { role } : {}), hal: String(page - 1) })}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Sebelumnya</Link> : null}
        {hasMore ? <Link href={`/admin/users?${new URLSearchParams({ ...(role ? { role } : {}), hal: String(page + 1) })}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Berikutnya</Link> : null}
      </nav>
    </div>
  );
}
