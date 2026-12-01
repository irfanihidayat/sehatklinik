/**
 * Aksi yang DITAMPILKAN untuk sebuah booking per role (murni, dapat diuji).
 * Ini cermin aturan fungsi SQL agar UI tidak menampilkan tombol yang pasti ditolak;
 * otorisasi sebenarnya tetap di database.
 */
export type Role = "ADMIN" | "RECEPTIONIST" | "DOCTOR" | "PATIENT";
export type Status =
  | "PENDING_PAYMENT" | "CONFIRMED" | "CHECKED_IN" | "IN_PROGRESS"
  | "COMPLETED" | "CANCELLED" | "NO_SHOW" | "EXPIRED";
export type Transition = "CHECKED_IN" | "IN_PROGRESS" | "COMPLETED" | "NO_SHOW";

export type BookingFacts = {
  status: Status;
  appointmentStart: string;
  expiresAt: string | null;
  rescheduleCount: number;
  /** tanggal appointment & hari ini dalam WIB (YYYY-MM-DD) */
  appointmentDate: string;
  today: string;
  isAssignedDoctor: boolean;
};

export type RuleFacts = {
  allowPatientCancel: boolean;
  allowPatientReschedule: boolean;
  cancelBeforeMinutes: number;
  rescheduleLimit: number;
};

/** Status untuk tampilan: pending yang lewat batas dianggap kedaluwarsa walau job belum berjalan. */
export function effectiveStatus(status: Status, expiresAt: string | null, now: Date): Status {
  return status === "PENDING_PAYMENT" && expiresAt && new Date(expiresAt) <= now ? "EXPIRED" : status;
}

export function allowedActions(role: Role, b: BookingFacts, rules: RuleFacts, now: Date) {
  const status = effectiveStatus(b.status, b.expiresAt, now);
  const start = new Date(b.appointmentStart).getTime();
  const beforeWindow = now.getTime() <= start - rules.cancelBeforeMinutes * 60e3;
  const staff = role === "ADMIN" || role === "RECEPTIONIST";

  let canCancel = false;
  let canReschedule = false;
  const transitions: Transition[] = [];

  if (role === "PATIENT") {
    canCancel = rules.allowPatientCancel && (status === "PENDING_PAYMENT" || (status === "CONFIRMED" && beforeWindow));
    canReschedule =
      rules.allowPatientReschedule &&
      (status === "PENDING_PAYMENT" || status === "CONFIRMED") &&
      b.rescheduleCount < rules.rescheduleLimit &&
      beforeWindow;
  }
  if (staff) {
    canCancel = status === "PENDING_PAYMENT" || status === "CONFIRMED" || status === "CHECKED_IN";
    canReschedule = status === "PENDING_PAYMENT" || status === "CONFIRMED";
    if (status === "CONFIRMED" && b.appointmentDate === b.today) transitions.push("CHECKED_IN");
    if (status === "CONFIRMED" && now.getTime() >= start) transitions.push("NO_SHOW");
  }
  if (staff || (role === "DOCTOR" && b.isAssignedDoctor)) {
    if (status === "CHECKED_IN") transitions.push("IN_PROGRESS");
    if (status === "IN_PROGRESS") transitions.push("COMPLETED");
  }
  return { status, canCancel, canReschedule, transitions };
}
