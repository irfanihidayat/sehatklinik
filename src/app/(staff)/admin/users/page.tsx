import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronLeft, ChevronRight, UserCheck, UserX } from "lucide-react";
import { listUsers } from "@/features/users/queries";
import { setUserActive } from "@/features/users/actions";
import { CreateStaffForm, RoleSelect } from "@/components/admin/users/user-forms";
import { ActionButton } from "@/components/forms/confirm-action";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { DataView } from "@/components/admin/data-view";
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
          <Link prefetch={false} key={l} href={v ? `/admin/users?role=${v}` : "/admin/users"} className={buttonVariants({ size: "sm", variant: (role ?? "") === v ? "secondary" : "ghost" })}>{l}</Link>
        ))}
      </nav>
      <DataView
        storageKey="admin-users"
        columns={[
          { key: "user", label: "Pengguna", hideInCard: true },
          { key: "role", label: "Role" },
          { key: "status", label: "Status" },
          { key: "lastSignIn", label: "Login terakhir", className: "whitespace-nowrap text-xs text-muted" },
          { key: "action", label: "Aksi" },
        ]}
        rows={rows.map((u) => {
          const user = <>{u.fullName || "—"}{u.isMe ? <Badge tone="info" className="ml-1">Anda</Badge> : null}<span className="block text-xs font-normal text-muted">{u.email}</span></>;
          return {
            id: u.id,
            label: u.email ?? u.fullName ?? u.id,
            title: user,
            cells: {
              user,
              role: u.isMe ? <span className="text-sm">{u.role}</span> : <RoleSelect userId={u.id} role={u.role} />,
              status: <Badge tone={u.isActive ? "success" : "neutral"}>{u.isActive ? "Aktif" : "Nonaktif"}</Badge>,
              lastSignIn: u.lastSignIn ? formatDateTime(u.lastSignIn) : "—",
              action: !u.isMe ? (
                <ActionButton
                  action={setUserActive}
                  fields={{ userId: u.id, active: String(!u.isActive) }}
                  variant={u.isActive ? "danger" : "outline"}
                  showSuccess
                  confirm={u.isActive ? { title: "Nonaktifkan akun?", description: `${u.email} tidak akan dapat masuk sampai diaktifkan kembali.`, confirmLabel: "Nonaktifkan" } : undefined}
                >
                  {u.isActive ? <><UserX className="h-4 w-4" aria-hidden /> Nonaktifkan</> : <><UserCheck className="h-4 w-4" aria-hidden /> Aktifkan</>}
                </ActionButton>
              ) : null,
            },
            csv: { Nama: u.fullName ?? "", Email: u.email ?? "", Role: u.role, Status: u.isActive ? "Aktif" : "Nonaktif", "Login terakhir": u.lastSignIn ? formatDateTime(u.lastSignIn) : "" },
          };
        })}
      />
      <nav aria-label="Halaman" className="flex justify-end gap-2">
        {page > 1 ? <Link prefetch={false} href={`/admin/users?${new URLSearchParams({ ...(role ? { role } : {}), hal: String(page - 1) })}`} className={buttonVariants({ variant: "outline", size: "sm" })}><ChevronLeft className="h-4 w-4" aria-hidden /> Sebelumnya</Link> : null}
        {hasMore ? <Link prefetch={false} href={`/admin/users?${new URLSearchParams({ ...(role ? { role } : {}), hal: String(page + 1) })}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Berikutnya <ChevronRight className="h-4 w-4" aria-hidden /></Link> : null}
      </nav>
    </div>
  );
}
