import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createPublicClient } from "@/lib/supabase/public";
import { isRealDate } from "@/features/schedules/logic";
import { clientIp, rateLimit } from "@/server/rate-limit";

const query = z.object({
  doctorId: z.uuid(),
  serviceId: z.uuid(),
  date: z.string().refine(isRealDate, "Tanggal tidak valid (YYYY-MM-DD)."),
});

/**
 * GET /api/availability?doctorId&serviceId&date=YYYY-MM-DD
 * Slot tersedia (informasi saja). Ketersediaan final divalidasi ulang secara atomik saat booking dibuat.
 */
export async function GET(request: NextRequest) {
  if (!(await rateLimit("availabilityIp", await clientIp()))) {
    return NextResponse.json({ error: "Terlalu banyak permintaan." }, { status: 429, headers: { "Retry-After": "60" } });
  }
  const parsed = query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: "Parameter tidak valid." }, { status: 400 });
  }
  const { doctorId, serviceId, date } = parsed.data;
  const { data, error } = await createPublicClient().rpc("get_available_slots", {
    p_doctor_id: doctorId,
    p_service_id: serviceId,
    p_date: date,
  });
  if (error) {
    console.error("[availability] rpc gagal", { code: error.code });
    return NextResponse.json({ error: "Gagal memuat jadwal." }, { status: 500 });
  }
  return NextResponse.json(
    { timezone: "Asia/Jakarta", slots: data.map((s) => ({ start: s.slot_start, end: s.slot_end })) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
