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

/**
 * Hanya izinkan redirect ke path internal (cegah open redirect).
 * Karakter kontrol dibuang dulu: parser URL mengabaikan tab/baris baru, sehingga "/\t/evil.com"
 * akan menjadi "//evil.com". Hasil akhir wajib tetap di origin yang sama.
 */
export function safeNextPath(next: unknown): string | null {
  if (typeof next !== "string") return null;
  const v = next.replace(/[\u0000-\u001F\u007F]/g, "");
  if (!v.startsWith("/") || v.startsWith("//") || v.includes("\\")) return null;
  const u = new URL(v, "http://origin.invalid");
  return u.origin === "http://origin.invalid" ? u.pathname + u.search + u.hash : null;
}
