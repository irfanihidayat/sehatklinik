import { cronHandler } from "@/server/cron-route";
import { bookingExpirationJob } from "@/server/jobs";

/** Rekonsiliasi pembayaran tertunda + kedaluwarsa booking belum dibayar. Disarankan tiap 5 menit. */
const handler = cronHandler("booking_expiration", bookingExpirationJob);
export const GET = handler;
export const POST = handler;
