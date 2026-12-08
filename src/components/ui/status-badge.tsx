"use client";

import { Badge, type BadgeProps } from "./badge";
import { useI18n } from "@/i18n/client";

type Tone = NonNullable<BadgeProps["tone"]>;

/** Warna status sesuai PRD §7 dan §8; label dari kamus bahasa. */
const BOOKING_TONE: Record<string, Tone> = {
  PENDING_PAYMENT: "warning", CONFIRMED: "success", CHECKED_IN: "info", IN_PROGRESS: "info",
  COMPLETED: "success", CANCELLED: "danger", NO_SHOW: "neutral", EXPIRED: "neutral",
};

const PAYMENT_TONE: Record<string, Tone> = {
  UNPAID: "neutral", PENDING: "warning", PAID: "success", FAILED: "danger", EXPIRED: "neutral",
  CANCELLED: "danger", REFUNDED: "info", PARTIALLY_REFUNDED: "info",
};

export function StatusBadge({ kind, status }: { kind: "booking" | "payment"; status: string }) {
  const { t } = useI18n();
  const label = t.status[kind][status] ?? status;
  const tone = (kind === "booking" ? BOOKING_TONE : PAYMENT_TONE)[status] ?? "neutral";
  return <Badge tone={tone}>{label}</Badge>;
}
