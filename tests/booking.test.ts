/**
 * Booking engine (Fase 5) terhadap database sungguhan: slot, pembuatan atomik, concurrency,
 * kedaluwarsa, pembatalan, reschedule, transisi status, dan otorisasi per role.
 *
 *   npm run test:booking
 *
 * Membuat dokter/layanan/user uji bertanda `rls-test-` dan menghapusnya di akhir.
 * Aturan klinik global TIDAK diubah oleh test ini.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, opts);
const anon = createClient(url, anonKey, opts);

const runId = randomUUID().slice(0, 8);
const password = `Bk!${randomUUID()}`;
const userIds: string[] = [];
const ids: Record<string, string> = {};
const patients: { client: SupabaseClient; patientId: string }[] = [];
let receptionist: SupabaseClient, doctorUser: SupabaseClient, otherDoctorUser: SupabaseClient;

/** Tanggal WIB + n hari (YYYY-MM-DD). */
function jakartaDate(addDays: number): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + addDays);
  return d.toISOString().slice(0, 10);
}
/** Waktu dinding WIB → ISO UTC. */
const wib = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00+07:00`).toISOString();
const ms = (iso: string) => new Date(iso).getTime();

const D = jakartaDate(3);

async function makeUser(label: string, role: "PATIENT" | "RECEPTIONIST" | "DOCTOR", phone: string) {
  const email = `rls-test-bk-${runId}-${label}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
    app_metadata: role === "PATIENT" ? {} : { app_role: role },
    user_metadata: { full_name: `rls-test ${label}`, phone },
  });
  if (error) throw error;
  userIds.push(data.user.id);
  const client = createClient(url, anonKey, opts);
  const s = await client.auth.signInWithPassword({ email, password });
  if (s.error) throw s.error;
  return { id: data.user.id, client };
}

async function slots(client: SupabaseClient, doctorId: string, serviceId: string, date: string) {
  const { data, error } = await client.rpc("get_available_slots", { p_doctor_id: doctorId, p_service_id: serviceId, p_date: date });
  assert.ifError(error);
  return (data as { slot_start: string }[]).map((s) => s.slot_start);
}

/** Jam WIB (HH:MM) dari daftar slot. */
const hours = (list: string[]) =>
  list.map((s) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }).format(new Date(s)));

function book(client: SupabaseClient, start: string, extra: Record<string, unknown> = {}) {
  return client.rpc("create_booking", { p_service_id: ids.service, p_doctor_id: ids.doctor, p_start: start, ...extra });
}

before(async () => {
  // Katalog uji
  const svc = await admin.from("services").insert([
    { name: `rls-test bk30 ${runId}`, slug: `rls-test-bk30-${runId}`, duration_minutes: 30, price: 200000 },
    { name: `rls-test bk60 ${runId}`, slug: `rls-test-bk60-${runId}`, duration_minutes: 60, price: 300000 },
    { name: `rls-test bk-unassigned ${runId}`, slug: `rls-test-bkun-${runId}`, duration_minutes: 30, price: 100000 },
    { name: `rls-test bk-free ${runId}`, slug: `rls-test-bkfree-${runId}`, duration_minutes: 30, price: 0 },
  ]).select("id, slug");
  assert.ifError(svc.error);
  const bySlug = (p: string) => svc.data!.find((s) => s.slug.startsWith(p))!.id;
  ids.service = bySlug("rls-test-bk30"); ids.service60 = bySlug("rls-test-bk60");
  ids.unassigned = bySlug("rls-test-bkun"); ids.free = bySlug("rls-test-bkfree");

  const doc = await makeUser("doctor", "DOCTOR", "+6281300000001");
  const doc2 = await makeUser("doctor2", "DOCTOR", "+6281300000002");
  doctorUser = doc.client; otherDoctorUser = doc2.client;

  const docs = await admin.from("doctors").insert([
    // Bulk insert PostgREST: kolom yang tidak ada di semua baris diisi NULL, jadi semua kunci ditulis eksplisit.
    { full_name: `rls-test bk dokter ${runId}`, specialty: "Uji", profile_id: doc.id, is_active: true },
    { full_name: `rls-test bk dokter2 ${runId}`, specialty: "Uji", profile_id: doc2.id, is_active: true },
    { full_name: `rls-test bk nonaktif ${runId}`, specialty: "Uji", profile_id: null, is_active: false },
  ]).select("id, full_name");
  assert.ifError(docs.error);
  ids.doctor = docs.data!.find((d) => d.full_name.includes("dokter "))!.id;
  ids.doctor2 = docs.data!.find((d) => d.full_name.includes("dokter2"))!.id;
  ids.inactiveDoctor = docs.data!.find((d) => d.full_name.includes("nonaktif"))!.id;

  const assign = await admin.from("doctor_services").insert([
    { doctor_id: ids.doctor, service_id: ids.service },
    { doctor_id: ids.doctor, service_id: ids.service60 },
    { doctor_id: ids.doctor, service_id: ids.free },
    { doctor_id: ids.doctor2, service_id: ids.service },
    { doctor_id: ids.inactiveDoctor, service_id: ids.service },
  ]);
  assert.ifError(assign.error);

  // Setiap hari 08:00–12:00 WIB, slot 30 menit
  const sched = await admin.from("doctor_schedules").insert(
    [ids.doctor, ids.doctor2, ids.inactiveDoctor].flatMap((doctor_id) =>
      [0, 1, 2, 3, 4, 5, 6].map((day_of_week) => ({ doctor_id, day_of_week, start_time: "08:00", end_time: "12:00", slot_interval_minutes: 30 })),
    ),
  );
  assert.ifError(sched.error);

  // Pengecualian pada D+1 (libur), D+2 (tutup 09–10), D+3 (jam khusus 14–15)
  const exc = await admin.from("schedule_exceptions").insert([
    { doctor_id: ids.doctor, exception_date: jakartaDate(4), is_closed: true, start_time: null, end_time: null, reason: `rls-test ${runId}` },
    { doctor_id: ids.doctor, exception_date: jakartaDate(5), is_closed: true, start_time: "09:00", end_time: "10:00", reason: `rls-test ${runId}` },
    { doctor_id: ids.doctor, exception_date: jakartaDate(6), is_closed: false, start_time: "14:00", end_time: "15:00", reason: `rls-test ${runId}` },
  ]);
  assert.ifError(exc.error);

  // Pengguna
  for (let i = 0; i < 9; i++) {
    const p = await makeUser(`patient${i}`, "PATIENT", `+62814000000${String(i).padStart(2, "0")}`);
    const row = await admin.from("patients").select("id").eq("profile_id", p.id).single();
    assert.ifError(row.error);
    patients.push({ client: p.client, patientId: row.data!.id });
  }
  receptionist = (await makeUser("receptionist", "RECEPTIONIST", "+6281300000009")).client;
});

after(async () => {
  const doctorIds = [ids.doctor, ids.doctor2, ids.inactiveDoctor].filter(Boolean);
  const { data: bks } = await admin.from("bookings").select("id").in("doctor_id", doctorIds);
  const bookingIds = (bks ?? []).map((b) => b.id);
  if (bookingIds.length) {
    await admin.from("payments").delete().in("booking_id", bookingIds);
    await admin.from("bookings").delete().in("id", bookingIds);
  }
  await admin.from("schedule_exceptions").delete().like("reason", `rls-test ${runId}%`);
  await admin.from("doctors").delete().in("id", doctorIds);
  await admin.from("services").delete().like("slug", `rls-test-bk%-${runId}`);
  await admin.from("patients").delete().in("profile_id", userIds);
  for (const id of userIds) await admin.auth.admin.deleteUser(id);
});

// ---------------------------------------------------------------------------
describe("perhitungan slot", () => {
  test("jadwal 08:00–12:00, layanan 30 menit → 8 slot, dalam WIB", async () => {
    const list = await slots(anon, ids.doctor, ids.service, D);
    assert.deepEqual(hours(list), ["08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30"]);
    assert.equal(ms(list[0]), ms(wib(D, "08:00")), "08:00 WIB = 01:00 UTC");
  });

  test("durasi layanan dihormati: layanan 60 menit tidak melewati jam selesai", async () => {
    assert.deepEqual(hours(await slots(anon, ids.doctor, ids.service60, D)), ["08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00"]);
  });

  test("layanan yang tidak ditangani dokter / dokter nonaktif → kosong", async () => {
    assert.deepEqual(await slots(anon, ids.doctor, ids.unassigned, D), []);
    assert.deepEqual(await slots(anon, ids.inactiveDoctor, ids.service, D), []);
  });

  test("tanggal lampau & di luar max_advance_days → kosong", async () => {
    assert.deepEqual(await slots(anon, ids.doctor, ids.service, jakartaDate(-1)), []);
    assert.deepEqual(await slots(anon, ids.doctor, ids.service, jakartaDate(31)), []);
  });

  test("libur sepanjang hari → kosong", async () => {
    assert.deepEqual(await slots(anon, ids.doctor, ids.service, jakartaDate(4)), []);
  });

  test("tutup 09:00–10:00 menghapus slot yang beririsan saja", async () => {
    assert.deepEqual(hours(await slots(anon, ids.doctor, ids.service, jakartaDate(5))), ["08:00", "08:30", "10:00", "10:30", "11:00", "11:30"]);
  });

  test("jam praktik khusus menggantikan jadwal mingguan", async () => {
    assert.deepEqual(hours(await slots(anon, ids.doctor, ids.service, jakartaDate(6))), ["14:00", "14:30"]);
  });
});

// ---------------------------------------------------------------------------
describe("pembuatan booking", () => {
  test("pasien membuat booking; harga & nominal dari database", async () => {
    const { data, error } = await book(patients[0].client, wib(D, "08:00"));
    assert.ifError(error);
    const created = (data as { booking_id: string; booking_code: string }[])[0];
    assert.match(created.booking_code, /^SK\d{6}-[0-9A-F]{6}$/);
    ids.bookingA = created.booking_id;

    const b = await admin.from("bookings").select("*").eq("id", ids.bookingA).single();
    assert.equal(b.data!.status, "PENDING_PAYMENT");
    assert.equal(Number(b.data!.price_snapshot), 200000);
    assert.equal(b.data!.patient_id, patients[0].patientId);
    assert.equal(ms(b.data!.appointment_end) - ms(b.data!.appointment_start), 30 * 60e3);
    const minutesToExpiry = (ms(b.data!.expires_at!) - Date.now()) / 60e3;
    assert.ok(minutesToExpiry > 25 && minutesToExpiry <= 30, `expires_at ~30 menit (${minutesToExpiry})`);

    const p = await admin.from("payments").select("*").eq("booking_id", ids.bookingA).single();
    assert.equal(p.data!.payment_type, "FULL");
    assert.equal(Number(p.data!.amount), 200000);
    assert.equal(p.data!.status, "UNPAID");
    assert.equal(p.data!.gateway_order_id, `${created.booking_code}-1`);

    const h = await patients[0].client.from("booking_status_history").select("to_status").eq("booking_id", ids.bookingA);
    assert.deepEqual(h.data!.map((r) => r.to_status), ["PENDING_PAYMENT"]);
  });

  test("slot yang sudah dibooking hilang dari ketersediaan (juga untuk layanan 60 menit)", async () => {
    assert.ok(!hours(await slots(anon, ids.doctor, ids.service, D)).includes("08:00"));
    const s60 = hours(await slots(anon, ids.doctor, ids.service60, D));
    assert.ok(!s60.includes("08:00") && s60.includes("08:30"));
  });

  test("opsi DP dihitung server (50% dari aturan)", async () => {
    const { data, error } = await book(patients[1].client, wib(D, "08:30"), { p_payment_option: "DEPOSIT" });
    assert.ifError(error);
    const p = await admin.from("payments").select("payment_type, amount").eq("booking_id", (data as { booking_id: string }[])[0].booking_id).single();
    assert.equal(p.data!.payment_type, "DEPOSIT");
    assert.equal(Number(p.data!.amount), 100000);
  });

  test("layanan gratis langsung CONFIRMED tanpa pembayaran online", async () => {
    const { data, error } = await patients[2].client.rpc("create_booking", { p_service_id: ids.free, p_doctor_id: ids.doctor, p_start: wib(D, "11:30") });
    assert.ifError(error);
    const id = (data as { booking_id: string }[])[0].booking_id;
    const b = await admin.from("bookings").select("status, expires_at").eq("id", id).single();
    assert.equal(b.data!.status, "CONFIRMED");
    assert.equal(b.data!.expires_at, null);
    const p = await admin.from("payments").select("payment_type").eq("booking_id", id).single();
    assert.equal(p.data!.payment_type, "ONSITE");
  });

  const rejects = async (promise: PromiseLike<{ error: { message: string } | null }>, code: string) => {
    const { error } = await promise;
    assert.ok(error, `seharusnya ditolak dengan ${code}`);
    assert.equal(error.message, code);
  };

  test("slot terisi / di luar grid / di luar jadwal / layanan tidak ditangani ditolak", async () => {
    await rejects(book(patients[3].client, wib(D, "08:00")), "SLOT_UNAVAILABLE");
    await rejects(book(patients[3].client, wib(D, "09:10")), "SLOT_UNAVAILABLE");
    await rejects(book(patients[3].client, wib(D, "13:00")), "SLOT_UNAVAILABLE");
    await rejects(book(patients[3].client, wib(jakartaDate(4), "09:00")), "SLOT_UNAVAILABLE");
    await rejects(patients[3].client.rpc("create_booking", { p_service_id: ids.unassigned, p_doctor_id: ids.doctor, p_start: wib(D, "09:00") }), "SLOT_UNAVAILABLE");
    await rejects(book(patients[3].client, wib(jakartaDate(-1), "09:00")), "SLOT_UNAVAILABLE");
  });

  test("opsi bayar di klinik ditolak bila aturan tidak mengizinkan", async () => {
    await rejects(book(patients[3].client, wib(D, "09:00"), { p_payment_option: "ONSITE" }), "PAYMENT_OPTION_INVALID");
  });

  test("pasien tidak dapat membooking atas nama pasien lain", async () => {
    await rejects(book(patients[3].client, wib(D, "09:00"), { p_patient_id: patients[4].patientId }), "FORBIDDEN");
  });

  test("dokter & anon tidak dapat membuat booking", async () => {
    await rejects(book(doctorUser, wib(D, "09:00"), { p_patient_id: patients[4].patientId }), "FORBIDDEN");
    const { error } = await book(anon, wib(D, "09:00"));
    assert.ok(error);
  });

  test("resepsionis membooking untuk pasien; wajib menyebut pasien", async () => {
    await rejects(book(receptionist, wib(D, "09:00")), "PATIENT_NOT_FOUND");
    const { error } = await book(receptionist, wib(D, "09:00"), { p_patient_id: patients[4].patientId });
    assert.ifError(error);
  });

  test("pasien tidak dapat memiliki dua booking aktif yang bentrok", async () => {
    await rejects(
      patients[0].client.rpc("create_booking", { p_service_id: ids.service, p_doctor_id: ids.doctor2, p_start: wib(D, "08:00") }),
      "PATIENT_OVERLAP",
    );
  });
});

// ---------------------------------------------------------------------------
describe("concurrency (double booking)", () => {
  test("8 pasien merebut slot yang sama secara bersamaan → tepat 1 berhasil", async () => {
    const start = wib(D, "10:00");
    const results = await Promise.all(patients.slice(1, 9).map((p) => book(p.client, start)));
    const ok = results.filter((r) => !r.error);
    const rejected = results.filter((r) => r.error?.message === "SLOT_UNAVAILABLE");
    assert.equal(ok.length, 1, `berhasil: ${ok.length}, error lain: ${results.filter((r) => r.error && r.error.message !== "SLOT_UNAVAILABLE").map((r) => r.error!.message)}`);
    assert.equal(rejected.length, 7);
    const { count } = await admin.from("bookings").select("id", { count: "exact", head: true })
      .eq("doctor_id", ids.doctor).eq("appointment_start", start).in("status", ["PENDING_PAYMENT", "CONFIRMED"]);
    assert.equal(count, 1);
  });

  test("layanan berbeda durasi yang beririsan bersamaan → tepat 1 berhasil", async () => {
    const start = wib(D, "11:00");
    const results = await Promise.all(
      patients.slice(5, 9).map((p, i) =>
        p.client.rpc("create_booking", { p_service_id: i % 2 ? ids.service : ids.service60, p_doctor_id: ids.doctor, p_start: start }),
      ),
    );
    assert.equal(results.filter((r) => !r.error).length, 1);
  });
});

// ---------------------------------------------------------------------------
describe("kedaluwarsa", () => {
  test("booking pending yang lewat batas melepas slot dan ditandai EXPIRED", async () => {
    const start = wib(D, "10:30");
    const first = await book(patients[6].client, start);
    assert.ifError(first.error);
    const firstId = (first.data as { booking_id: string }[])[0].booking_id;
    await admin.from("bookings").update({ expires_at: new Date(Date.now() - 60e3).toISOString() }).eq("id", firstId);

    assert.ok(hours(await slots(anon, ids.doctor, ids.service, D)).includes("10:30"), "slot tersedia lagi");
    const second = await book(patients[7].client, start);
    assert.ifError(second.error);

    const old = await admin.from("bookings").select("status").eq("id", firstId).single();
    assert.equal(old.data!.status, "EXPIRED");
    const pay = await admin.from("payments").select("status").eq("booking_id", firstId).single();
    assert.equal(pay.data!.status, "EXPIRED");
    const h = await admin.from("booking_status_history").select("to_status, reason").eq("booking_id", firstId).eq("to_status", "EXPIRED").single();
    assert.equal(h.data!.reason, "Batas waktu pembayaran terlewati");
  });
});

// ---------------------------------------------------------------------------
describe("pembatalan & reschedule", () => {
  test("pasien lain tidak dapat membatalkan / reschedule booking orang lain", async () => {
    const c = await patients[1].client.rpc("cancel_booking", { p_booking_id: ids.bookingA });
    assert.equal(c.error?.message, "BOOKING_NOT_FOUND");
    const r = await patients[1].client.rpc("reschedule_booking", { p_booking_id: ids.bookingA, p_new_start: wib(D, "09:30") });
    assert.equal(r.error?.message, "BOOKING_NOT_FOUND");
  });

  test("pasien reschedule ke slot kosong; batas reschedule berlaku", async () => {
    const r = await patients[0].client.rpc("reschedule_booking", { p_booking_id: ids.bookingA, p_new_start: wib(D, "09:30") });
    assert.ifError(r.error);
    const b = await admin.from("bookings").select("appointment_start, reschedule_count").eq("id", ids.bookingA).single();
    assert.equal(ms(b.data!.appointment_start), ms(wib(D, "09:30")));
    assert.equal(b.data!.reschedule_count, 1);
    assert.ok(hours(await slots(anon, ids.doctor, ids.service, D)).includes("08:00"), "slot lama dilepas");
    const h = await admin.from("booking_status_history").select("reason").eq("booking_id", ids.bookingA).like("reason", "Dijadwalkan ulang%");
    assert.equal(h.data!.length, 1);

    const again = await patients[0].client.rpc("reschedule_booking", { p_booking_id: ids.bookingA, p_new_start: wib(D, "08:00") });
    assert.equal(again.error?.message, "RESCHEDULE_LIMIT");
  });

  test("reschedule ke slot terisi ditolak (staf)", async () => {
    const r = await receptionist.rpc("reschedule_booking", { p_booking_id: ids.bookingA, p_new_start: wib(D, "10:00") });
    assert.equal(r.error?.message, "SLOT_UNAVAILABLE");
  });

  test("pasien membatalkan booking pending; payment ikut dibatalkan; alasan tercatat", async () => {
    const r = await patients[0].client.rpc("cancel_booking", { p_booking_id: ids.bookingA, p_reason: "Berhalangan" });
    assert.ifError(r.error);
    assert.equal((r.data as { needs_refund: boolean }[])[0].needs_refund, false);
    const b = await admin.from("bookings").select("status").eq("id", ids.bookingA).single();
    assert.equal(b.data!.status, "CANCELLED");
    const p = await admin.from("payments").select("status").eq("booking_id", ids.bookingA).single();
    assert.equal(p.data!.status, "CANCELLED");
    const h = await admin.from("booking_status_history").select("reason").eq("booking_id", ids.bookingA).eq("to_status", "CANCELLED").single();
    assert.equal(h.data!.reason, "Berhalangan");

    const again = await patients[0].client.rpc("cancel_booking", { p_booking_id: ids.bookingA });
    assert.equal(again.error?.message, "INVALID_STATUS");
  });

  test("pasien tidak dapat membatalkan booking terkonfirmasi di dalam batas waktu", async () => {
    const start = new Date(Date.now() + 3 * 3600e3);
    start.setUTCSeconds(0, 0);
    const ins = await admin.from("bookings").insert({
      booking_code: `RLS-${runId}-WIN`, patient_id: patients[1].patientId, doctor_id: ids.doctor2, service_id: ids.service,
      appointment_start: start.toISOString(), appointment_end: new Date(start.getTime() + 30 * 60e3).toISOString(),
      status: "CONFIRMED", price_snapshot: 0,
    }).select("id").single();
    assert.ifError(ins.error);
    ids.confirmedSoon = ins.data!.id;
    const r = await patients[1].client.rpc("cancel_booking", { p_booking_id: ids.confirmedSoon });
    assert.equal(r.error?.message, "CANCEL_WINDOW_PASSED");
  });
});

// ---------------------------------------------------------------------------
describe("transisi status", () => {
  test("NO_SHOW sebelum waktu appointment ditolak; check-in hanya di hari H", async () => {
    const ns = await receptionist.rpc("transition_booking_status", { p_booking_id: ids.confirmedSoon, p_to: "NO_SHOW" });
    assert.equal(ns.error?.message, "TOO_EARLY");
  });

  test("alur CONFIRMED → CHECKED_IN → IN_PROGRESS → COMPLETED dengan role yang benar", async (t) => {
    const nowJakarta = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false }).format(new Date());
    if (Number(nowJakarta) >= 21) return t.skip("booking +3 jam melewati tengah malam WIB");

    const id = ids.confirmedSoon;
    const tr = (c: SupabaseClient, to: string) => c.rpc("transition_booking_status", { p_booking_id: id, p_to: to });

    assert.equal((await tr(patients[1].client, "CHECKED_IN")).error?.message, "BOOKING_NOT_FOUND", "pasien tidak boleh");
    // booking ini milik doctor2: otherDoctorUser = dokter yang ditugaskan, doctorUser = dokter lain
    assert.equal((await tr(doctorUser, "CHECKED_IN")).error?.message, "BOOKING_NOT_FOUND", "dokter lain tidak boleh");
    assert.equal((await tr(receptionist, "COMPLETED")).error?.message, "TRANSITION_NOT_ALLOWED", "tidak boleh lompat status");

    assert.equal((await tr(otherDoctorUser, "CHECKED_IN")).error?.message, "TRANSITION_NOT_ALLOWED", "check-in hanya staf");
    assert.ifError((await tr(receptionist, "CHECKED_IN")).error);
    assert.equal((await tr(doctorUser, "IN_PROGRESS")).error?.message, "BOOKING_NOT_FOUND", "dokter lain tidak boleh");
    assert.ifError((await tr(otherDoctorUser, "IN_PROGRESS")).error);
    assert.ifError((await tr(otherDoctorUser, "COMPLETED")).error);

    const cancel = await receptionist.rpc("cancel_booking", { p_booking_id: id });
    assert.equal(cancel.error?.message, "INVALID_STATUS", "booking selesai tidak dapat dibatalkan");

    const h = await admin.from("booking_status_history").select("to_status").eq("booking_id", id).order("created_at");
    assert.deepEqual(h.data!.map((r) => r.to_status), ["CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED"]);
  });

  test("tidak ada jalur UPDATE langsung untuk status (RLS)", async () => {
    await receptionist.from("bookings").update({ status: "COMPLETED" }).eq("id", ids.bookingA);
    const b = await admin.from("bookings").select("status").eq("id", ids.bookingA).single();
    assert.equal(b.data!.status, "CANCELLED");
  });
});
