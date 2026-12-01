export type NavItem = {
  title: string;
  href: string;
  /** false = modul belum diimplementasikan; ditampilkan nonaktif, bukan link palsu. */
  available: boolean;
};

export const siteConfig = {
  name: "SehatKlinik",
  description: "Booking janji temu klinik secara online.",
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

export const adminNav: NavItem[] = [
  { title: "Dashboard", href: "/admin", available: true },
  { title: "Booking", href: "/admin/bookings", available: false },
  { title: "Pembayaran", href: "/admin/payments", available: false },
  { title: "Pasien", href: "/admin/patients", available: false },
  { title: "Dokter", href: "/admin/doctors", available: false },
  { title: "Layanan", href: "/admin/services", available: false },
  { title: "Jadwal Dokter", href: "/admin/schedules", available: false },
  { title: "Website CMS", href: "/admin/cms", available: false },
  { title: "Template WhatsApp", href: "/admin/whatsapp", available: false },
  { title: "Aturan", href: "/admin/rules", available: false },
  { title: "Pengguna", href: "/admin/users", available: false },
  { title: "Audit Log", href: "/admin/audit-logs", available: false },
  { title: "Pengaturan", href: "/admin/settings", available: false },
];

export const doctorNav: NavItem[] = [
  { title: "Dashboard", href: "/doctor", available: true },
  { title: "Jadwal Saya", href: "/doctor/schedule", available: false },
  { title: "Appointment", href: "/doctor/appointments", available: false },
];

export const patientNav: NavItem[] = [
  { title: "Beranda", href: "/patient", available: true },
  { title: "Booking Saya", href: "/patient/bookings", available: false },
  { title: "Profil", href: "/patient/profile", available: false },
];
