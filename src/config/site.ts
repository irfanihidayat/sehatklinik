import type { AppRole } from "@/lib/auth/roles";

export type NavItem = {
  title: string;
  href: string;
  /** false = modul belum diimplementasikan; ditampilkan nonaktif, bukan link palsu. */
  available: boolean;
  /**
   * Role yang melihat menu ini (hanya tampilan). Otorisasi sebenarnya ada di server (RoleGate,
   * requireRole, RLS). Tanpa nilai = semua role yang boleh mengakses area tersebut.
   */
  roles?: AppRole[];
};

export const siteConfig = {
  name: "SehatinYuk",
  description: "Booking janji temu klinik secara online.",
  /** Lokasi peta di halaman Kontak (Google Maps embed tanpa API key). */
  mapAddress: "Jl. GBA 2 No.30 Blok C4, Cipagalo, Bojongsoang, Bandung Regency, West Java 40287",
};

export const publicNav: NavItem[] = [
  { title: "Layanan", href: "/layanan", available: true },
  { title: "Dokter", href: "/dokter", available: true },
  { title: "Tentang", href: "/tentang", available: true },
  { title: "FAQ", href: "/faq", available: true },
  { title: "Kontak", href: "/kontak", available: true },
];

export const legalNav: NavItem[] = [
  { title: "Syarat & Ketentuan", href: "/syarat-ketentuan", available: true },
  { title: "Kebijakan Privasi", href: "/kebijakan-privasi", available: true },
];

const ADMIN_ONLY: AppRole[] = ["ADMIN"];

export const adminNav: NavItem[] = [
  { title: "Dashboard", href: "/admin", available: true },
  { title: "Booking", href: "/admin/bookings", available: true },
  { title: "Pembayaran", href: "/admin/payments", available: true },
  { title: "Pasien", href: "/admin/patients", available: true },
  { title: "Dokter", href: "/admin/doctors", available: true, roles: ADMIN_ONLY },
  { title: "Layanan", href: "/admin/services", available: true, roles: ADMIN_ONLY },
  { title: "Jadwal Dokter", href: "/admin/schedules", available: true, roles: ADMIN_ONLY },
  { title: "Website CMS", href: "/admin/cms", available: true, roles: ADMIN_ONLY },
  { title: "WhatsApp", href: "/admin/whatsapp", available: true, roles: ADMIN_ONLY },
  { title: "Aturan", href: "/admin/rules", available: true, roles: ADMIN_ONLY },
  { title: "Pengguna", href: "/admin/users", available: true, roles: ADMIN_ONLY },
  { title: "Audit Log", href: "/admin/audit-logs", available: true, roles: ADMIN_ONLY },
  { title: "Pengaturan", href: "/admin/settings", available: true, roles: ADMIN_ONLY },
];

export const doctorNav: NavItem[] = [
  { title: "Appointment", href: "/doctor", available: true },
  { title: "Jadwal Saya", href: "/doctor/schedule", available: false },
];

export const patientNav: NavItem[] = [
  { title: "Beranda", href: "/patient", available: true },
  { title: "Booking Saya", href: "/patient/bookings", available: true },
  { title: "Profil", href: "/patient/profile", available: false },
];
