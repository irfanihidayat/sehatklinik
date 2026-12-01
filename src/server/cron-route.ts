import "server-only";
import { checkCronAuth } from "./cron-auth";
import { runJob } from "./jobs";

/** Handler cron standar: auth CRON_SECRET → runJob (tercatat & terkunci) → ringkasan JSON. */
export function cronHandler(job: string, fn: () => Promise<Record<string, unknown>>) {
  return async (request: Request) => {
    const denied = checkCronAuth(request);
    if (denied) return denied;
    const result = await runJob(job, fn);
    return Response.json(result, { status: result.status === "FAILED" ? 500 : 200 });
  };
}
