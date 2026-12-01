import { Badge, type BadgeProps } from "./badge";

type Tone = NonNullable<BadgeProps["tone"]>;

/** Label & warna status sesuai PRD §7 dan §8. */
const BOOKING: Record<string, [string, Tone]> = {
  PENDING_PAYMENT: ["Menunggu Pembayaran", "warning"],
  CONFIRMED: ["Terkonfirmasi", "success"],
  CHECKED_IN: ["Check-in", "info"],
  IN_PROGRESS: ["Berlangsung", "info"],
  COMPLETED: ["Selesai", "success"],
  CANCELLED: ["Dibatalkan", "danger"],
  NO_SHOW: ["Tidak Hadir", "neutral"],
  EXPIRED: ["Kedaluwarsa", "neutral"],
};

const PAYMENT: Record<string, [string, Tone]> = {
  UNPAID: ["Belum Dibayar", "neutral"],
  PENDING: ["Pending", "warning"],
  PAID: ["Lunas", "success"],
  FAILED: ["Gagal", "danger"],
  EXPIRED: ["Kedaluwarsa", "neutral"],
  CANCELLED: ["Dibatalkan", "danger"],
  REFUNDED: ["Dikembalikan", "info"],
  PARTIALLY_REFUNDED: ["Dikembalikan Sebagian", "info"],
};

export function StatusBadge({ kind, status }: { kind: "booking" | "payment"; status: string }) {
  const [label, tone] = (kind === "booking" ? BOOKING : PAYMENT)[status] ?? [status, "neutral"];
  return <Badge tone={tone}>{label}</Badge>;
}
