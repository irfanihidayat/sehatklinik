"use client";

import { createContext, useContext, useEffect } from "react";
import type { AppRole } from "@/lib/auth/roles";

/** Role pengguna untuk menyaring menu (tampilan saja). null = belum diketahui. */
export const NavRoleContext = createContext<{ role: AppRole | null; setRole: (r: AppRole) => void }>({
  role: null,
  setRole: () => undefined,
});

/** Dirender di dalam <Suspense> setelah sesi diverifikasi di server; menyampaikan role ke menu. */
export function NavRoleSync({ role }: { role: AppRole }) {
  const { setRole } = useContext(NavRoleContext);
  useEffect(() => setRole(role), [role, setRole]);
  return null;
}
