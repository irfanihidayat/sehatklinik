import { cronHandler } from "@/server/cron-route";
import { remindersJob } from "@/server/jobs";

/** Alias dari /api/cron/appointment-reminders (job & kunci yang sama → tidak pernah berjalan ganda). */
const handler = cronHandler("appointment_reminders", remindersJob);
export const GET = handler;
export const POST = handler;
