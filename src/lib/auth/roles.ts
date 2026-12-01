export const ROLES = ["ADMIN", "RECEPTIONIST", "DOCTOR", "PATIENT"] as const;
export type AppRole = (typeof ROLES)[number];

/** Halaman awal tiap role setelah login. */
export function homeForRole(role: AppRole): string {
  switch (role) {
    case "ADMIN":
    case "RECEPTIONIST":
      return "/admin";
    case "DOCTOR":
      return "/doctor";
    case "PATIENT":
      return "/patient";
  }
}

/** Area terproteksi dan role yang diizinkan. */
export const PROTECTED_AREAS: { prefix: string; roles: readonly AppRole[] }[] = [
  { prefix: "/admin", roles: ["ADMIN", "RECEPTIONIST"] },
  { prefix: "/doctor", roles: ["DOCTOR"] },
  { prefix: "/patient", roles: ["PATIENT"] },
];

/** Hanya izinkan redirect ke path internal (cegah open redirect). */
export function safeNextPath(next: unknown): string | null {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return null;
  }
  return next;
}
