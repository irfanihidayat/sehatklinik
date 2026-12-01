import { LogOut } from "lucide-react";
import { signOut } from "@/features/auth/actions";
import { getSessionProfile } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";
import { NavRoleSync } from "@/components/layout/nav-role";

const ROLE_LABEL = { ADMIN: "Admin", RECEPTIONIST: "Resepsionis", DOCTOR: "Dokter", PATIENT: "Pasien" } as const;

export async function UserMenu() {
  const profile = await getSessionProfile();
  if (!profile) return null;
  return (
    <div className="flex items-center gap-3">
      <NavRoleSync role={profile.role} />
      <div className="hidden text-right sm:block">
        <p className="text-sm font-semibold leading-tight">{profile.fullName || profile.email}</p>
        <p className="text-xs text-muted">{ROLE_LABEL[profile.role]}</p>
      </div>
      <form action={signOut}>
        <Button type="submit" variant="outline" size="sm" aria-label="Keluar">
          <LogOut className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">Keluar</span>
        </Button>
      </form>
    </div>
  );
}
