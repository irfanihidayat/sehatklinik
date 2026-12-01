import { cronHandler } from "@/server/cron-route";
import { remindersJob } from "@/server/jobs";

/** Kirim notifikasi jatuh tempo (pengingat H-1 & hari H, retry). Disarankan tiap 5 menit. */
const handler = cronHandler("appointment_reminders", remindersJob);
export const GET = handler;
export const POST = handler;
