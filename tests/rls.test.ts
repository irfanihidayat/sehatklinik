/**
 * RLS & authorization test terhadap database Supabase sungguhan (docs/DATABASE_ERD.md §4).
 *
 * Menjalankan query dengan sesi per role (anon, 2 pasien, dokter, resepsionis, admin).
 * Membuat user & data uji bertanda `rls-test-` lalu menghapusnya di akhir.
 * JANGAN jalankan terhadap database production.
 *
 *   npm run test:rls
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
assert.ok(url && anonKey && serviceKey, "Env Supabase belum lengkap (.env.local).");

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, serviceKey, opts);
const anon = createClient(url, anonKey, opts);

const runId = randomUUID().slice(0, 8);
const password = `Rls!${randomUUID()}`;
const createdUserIds: string[] = [];
const ids: Record<string, string> = {};

type Role = "ADMIN" | "RECEPTIONIST" | "DOCTOR" | "PATIENT";

async function makeUser(label: string, role: Role, phone: string): Promise<{ id: string; client: SupabaseClient }> {
  const email = `rls-test-${runId}-${label}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: role === "PATIENT" ? {} : { app_role: role },
    user_metadata: { full_name: `rls-test ${label}`, phone },
  });
  if (error) throw error;
  createdUserIds.push(data.user.id);
  const client = createClient(url, anonKey, opts);
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { id: data.user.id, client };
}

let patientA: SupabaseClient, patientB: SupabaseClient, doctor: SupabaseClient;
let receptionist: SupabaseClient, adminUser: SupabaseClient;

before(async () => {
  const a = await makeUser("patient-a", "PATIENT", "+6281100000001");
  const b = await makeUser("patient-b", "PATIENT", "+6281100000002");
  const d = await makeUser("doctor", "DOCTOR", "+6281100000003");
  const r = await makeUser("receptionist", "RECEPTIONIST", "+6281100000004");
  const ad = await makeUser("admin", "ADMIN", "+6281100000005");
  patientA = a.client; patientB = b.client; doctor = d.client; receptionist = r.client; adminUser = ad.client;
  ids.profileA = a.id;

  const pa = await admin.from("patients").select("id").eq("profile_id", a.id).single();
  const pb = await admin.from("patients").select("id").eq("profile_id", b.id).single();
  assert.ifError(pa.error); assert.ifError(pb.error);
  ids.patientA = pa.data!.id; ids.patientB = pb.data!.id;

  const doc = await admin.from("doctors").insert({ full_name: `rls-test dokter ${runId}`, specialty: "Uji", profile_id: d.id }).select("id").single();
  const doc2 = await admin.from("doctors").insert({ full_name: `rls-test dokter2 ${runId}`, specialty: "Uji" }).select("id").single();
  const svc = await admin.from("services").insert({ name: `rls-test ${runId}`, slug: `rls-test-${runId}`, duration_minutes: 30, price: 100000 }).select("id").single();
  const inactive = await admin.from("services").insert({ name: `rls-test off ${runId}`, slug: `rls-test-off-${runId}`, duration_minutes: 30, price: 1, is_active: false }).select("id").single();
  assert.ifError(doc.error); assert.ifError(doc2.error); assert.ifError(svc.error); assert.ifError(inactive.error);
  ids.doctor = doc.data!.id; ids.doctor2 = doc2.data!.id; ids.service = svc.data!.id; ids.inactiveService = inactive.data!.id;

  const start = new Date(Date.UTC(2099, 0, 5, 2, 0)); // jauh di masa depan
  const mk = (code: string, patient: string, doctorId: string, offsetH: number) => ({
    booking_code: `RLS-${runId}-${code}`,
    patient_id: patient,
    doctor_id: doctorId,
    service_id: ids.service,
    appointment_start: new Date(start.getTime() + offsetH * 3600e3).toISOString(),
    appointment_end: new Date(start.getTime() + offsetH * 3600e3 + 30 * 60e3).toISOString(),
    price_snapshot: 100000,
  });
  const bk = await admin.from("bookings").insert([
    mk("A", ids.patientA, ids.doctor, 0),
    mk("B", ids.patientB, ids.doctor2, 0),
  ]).select("id, booking_code");
  assert.ifError(bk.error);
  ids.bookingA = bk.data!.find((x) => x.booking_code.endsWith("-A"))!.id;
  ids.bookingB = bk.data!.find((x) => x.booking_code.endsWith("-B"))!.id;

  const pay = await admin.from("payments").insert([
    { booking_id: ids.bookingA, gateway_order_id: `RLS-${runId}-A`, amount: 100000, payment_type: "FULL" },
    { booking_id: ids.bookingB, gateway_order_id: `RLS-${runId}-B`, amount: 100000, payment_type: "FULL" },
  ]).select("id, gateway_order_id");
  assert.ifError(pay.error);
  ids.paymentA = pay.data!.find((x) => x.gateway_order_id.endsWith("-A"))!.id;
});

after(async () => {
  await admin.from("faqs").delete().like("question", `rls-test ${runId}%`);
  await admin.from("site_pages").delete().like("slug", `rls-test-${runId}%`);
  await admin.storage.from("public-media").remove([`hero/rls-test-${runId}-admin.png`, `hero/rls-test-${runId}-recep.png`]);
  await admin.from("payments").delete().like("gateway_order_id", `RLS-${runId}-%`);
  await admin.from("bookings").delete().like("booking_code", `RLS-${runId}-%`);
  await admin.from("services").delete().like("slug", `rls-test-%${runId}`);
  await admin.from("doctors").delete().like("full_name", `rls-test %${runId}`);
  await admin.from("patients").delete().in("profile_id", createdUserIds);
  for (const id of createdUserIds) await admin.auth.admin.deleteUser(id);
});

describe("anon (publik)", () => {
  test("hanya melihat layanan aktif", async () => {
    const { data, error } = await anon.from("services").select("id").in("id", [ids.service, ids.inactiveService]);
    assert.ifError(error);
    assert.deepEqual(data!.map((r) => r.id), [ids.service]);
  });

  for (const table of ["patients", "bookings", "payments", "profiles", "payment_events", "audit_logs", "notification_logs", "doctor_private"]) {
    test(`tidak dapat membaca ${table}`, async () => {
      const { data, error } = await anon.from(table).select("*").limit(1);
      assert.ok(error || data!.length === 0, `anon dapat membaca ${table}`);
    });
  }

  test("tidak dapat menulis layanan", async () => {
    const { error } = await anon.from("services").insert({ name: "x", slug: `x-${runId}`, duration_minutes: 30, price: 1 });
    assert.ok(error);
  });
});

describe("pasien", () => {
  test("signup membuat profil PATIENT dan record pasien", async () => {
    const { data } = await patientA.from("profiles").select("role").eq("id", ids.profileA).single();
    assert.equal(data!.role, "PATIENT");
  });

  test("hanya melihat record pasien miliknya", async () => {
    const { data } = await patientA.from("patients").select("id");
    assert.deepEqual(data!.map((r) => r.id), [ids.patientA]);
  });

  test("tidak dapat membaca pasien lain lewat ID (IDOR)", async () => {
    const { data } = await patientA.from("patients").select("id").eq("id", ids.patientB);
    assert.equal(data!.length, 0);
  });

  test("hanya melihat booking & payment miliknya", async () => {
    const b = await patientA.from("bookings").select("id").like("booking_code", `RLS-${runId}-%`);
    assert.deepEqual(b.data!.map((r) => r.id), [ids.bookingA]);
    const p = await patientA.from("payments").select("id").like("gateway_order_id", `RLS-${runId}-%`);
    assert.deepEqual(p.data!.map((r) => r.id), [ids.paymentA]);
    const other = await patientB.from("bookings").select("id").eq("id", ids.bookingA);
    assert.equal(other.data!.length, 0);
  });

  test("tidak dapat menaikkan role sendiri", async () => {
    const { error } = await patientA.from("profiles").update({ role: "ADMIN" }).eq("id", ids.profileA);
    assert.ok(error, "update role seharusnya ditolak");
    const { data } = await admin.from("profiles").select("role").eq("id", ids.profileA).single();
    assert.equal(data!.role, "PATIENT");
  });

  test("dapat mengubah nama sendiri", async () => {
    const { error } = await patientA.from("profiles").update({ full_name: "rls-test patient-a renamed" }).eq("id", ids.profileA);
    assert.ifError(error);
  });

  test("tidak dapat mengubah status booking", async () => {
    await patientA.from("bookings").update({ status: "CONFIRMED" }).eq("id", ids.bookingA);
    const { data } = await admin.from("bookings").select("status").eq("id", ids.bookingA).single();
    assert.equal(data!.status, "PENDING_PAYMENT");
  });

  test("tidak dapat mengubah status pembayaran", async () => {
    await patientA.from("payments").update({ status: "PAID" }).eq("id", ids.paymentA);
    const { data } = await admin.from("payments").select("status").eq("id", ids.paymentA).single();
    assert.equal(data!.status, "UNPAID");
  });

  test("tidak dapat membuat booking langsung", async () => {
    const { error } = await patientA.from("bookings").insert({
      booking_code: `RLS-${runId}-X`, patient_id: ids.patientA, doctor_id: ids.doctor2, service_id: ids.service,
      appointment_start: "2099-02-01T02:00:00Z", appointment_end: "2099-02-01T02:30:00Z", price_snapshot: 0,
    });
    assert.ok(error);
  });

  test("tidak dapat membaca template notifikasi", async () => {
    const { data } = await patientA.from("notification_templates").select("id");
    assert.equal(data?.length ?? 0, 0);
  });
});

describe("dokter", () => {
  test("hanya melihat booking yang ditugaskan kepadanya", async () => {
    const { data } = await doctor.from("bookings").select("id").like("booking_code", `RLS-${runId}-%`);
    assert.deepEqual(data!.map((r) => r.id), [ids.bookingA]);
  });

  test("hanya melihat pasien dari booking miliknya", async () => {
    const { data } = await doctor.from("patients").select("id").in("id", [ids.patientA, ids.patientB]);
    assert.deepEqual(data!.map((r) => r.id), [ids.patientA]);
  });

  test("tidak dapat membaca payment", async () => {
    const { data } = await doctor.from("payments").select("id").like("gateway_order_id", `RLS-${runId}-%`);
    assert.equal(data!.length, 0);
  });
});

describe("resepsionis", () => {
  test("dapat membaca pasien dan booking", async () => {
    const p = await receptionist.from("patients").select("id").in("id", [ids.patientA, ids.patientB]);
    assert.equal(p.data!.length, 2);
    const b = await receptionist.from("bookings").select("id").like("booking_code", `RLS-${runId}-%`);
    assert.equal(b.data!.length, 2);
  });

  test("tidak dapat membaca payment_events atau audit_logs", async () => {
    const e = await receptionist.from("payment_events").select("id").limit(1);
    const a = await receptionist.from("audit_logs").select("id").limit(1);
    assert.equal(e.data!.length, 0);
    assert.equal(a.data!.length, 0);
  });

  test("tidak dapat mengubah layanan atau aturan klinik", async () => {
    await receptionist.from("services").update({ price: 1 }).eq("id", ids.service);
    const { data } = await admin.from("services").select("price").eq("id", ids.service).single();
    assert.equal(Number(data!.price), 100000);
    const { error } = await receptionist.from("clinic_rules").insert({ key: `rls_test_${runId}`, value_json: true });
    assert.ok(error);
  });
});

describe("admin", () => {
  test("dapat mengelola layanan", async () => {
    const { error } = await adminUser.from("services").update({ sort_order: 99 }).eq("id", ids.service);
    assert.ifError(error);
    const { data } = await admin.from("services").select("sort_order").eq("id", ids.service).single();
    assert.equal(data!.sort_order, 99);
  });

  test("dapat membaca layanan nonaktif dan audit log", async () => {
    const s = await adminUser.from("services").select("id").eq("id", ids.inactiveService);
    assert.equal(s.data!.length, 1);
    const a = await adminUser.from("audit_logs").select("id").limit(1);
    assert.ifError(a.error);
  });
});

describe("database constraints", () => {
  test("exclusion constraint mencegah booking overlap untuk dokter yang sama", async () => {
    const { error } = await admin.from("bookings").insert({
      booking_code: `RLS-${runId}-OVERLAP`, patient_id: ids.patientB, doctor_id: ids.doctor, service_id: ids.service,
      appointment_start: "2099-01-05T02:15:00Z", appointment_end: "2099-01-05T02:45:00Z", price_snapshot: 0,
    });
    assert.ok(error, "overlap seharusnya ditolak");
    assert.equal(error!.code, "23P01");
  });

  test("perubahan status booking tercatat di history", async () => {
    const { data } = await admin.from("booking_status_history").select("to_status").eq("booking_id", ids.bookingA);
    assert.ok(data!.some((r) => r.to_status === "PENDING_PAYMENT"));
  });
});

describe("CMS", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

  before(async () => {
    const f = await admin.from("faqs").insert([
      { question: `rls-test ${runId} published`, answer: "a", is_published: true },
      { question: `rls-test ${runId} draft`, answer: "b", is_published: false },
    ]);
    const p = await admin.from("site_pages").insert([
      { slug: `rls-test-${runId}-pub`, title: "pub", status: "PUBLISHED" },
      { slug: `rls-test-${runId}-draft`, title: "draft", status: "DRAFT" },
    ]);
    assert.ifError(f.error); assert.ifError(p.error);
  });

  test("publik hanya melihat FAQ & halaman yang terbit", async () => {
    const f = await anon.from("faqs").select("question").like("question", `rls-test ${runId}%`);
    assert.deepEqual(f.data!.map((r) => r.question), [`rls-test ${runId} published`]);
    const p = await anon.from("site_pages").select("slug").like("slug", `rls-test-${runId}%`);
    assert.deepEqual(p.data!.map((r) => r.slug), [`rls-test-${runId}-pub`]);
  });

  test("published_at terisi otomatis saat terbit", async () => {
    const { data } = await admin.from("site_pages").select("published_at").eq("slug", `rls-test-${runId}-pub`).single();
    assert.ok(data!.published_at);
  });

  test("resepsionis & pasien tidak dapat menulis konten CMS", async () => {
    for (const c of [receptionist, patientA]) {
      const f = await c.from("faqs").insert({ question: `rls-test ${runId} hack`, answer: "x", is_published: true });
      assert.ok(f.error);
      await c.from("site_pages").update({ title: "hacked" }).eq("slug", `rls-test-${runId}-pub`);
      await c.from("site_settings").update({ value_json: { hacked: true } }).eq("key", "home.hero");
    }
    const page = await admin.from("site_pages").select("title").eq("slug", `rls-test-${runId}-pub`).single();
    assert.equal(page.data!.title, "pub");
    const hero = await admin.from("site_settings").select("value_json").eq("key", "home.hero").single();
    assert.ok(!(hero.data!.value_json as Record<string, unknown>).hacked);
  });

  test("admin dapat mengelola FAQ", async () => {
    const { error } = await adminUser.from("faqs").insert({ question: `rls-test ${runId} by admin`, answer: "x" });
    assert.ifError(error);
  });

  test("halaman sistem tidak dapat dihapus, bahkan oleh admin", async () => {
    const { error } = await adminUser.from("site_pages").delete().eq("slug", "tentang");
    assert.ok(error);
    const { data } = await admin.from("site_pages").select("id").eq("slug", "tentang");
    assert.equal(data!.length, 1);
  });

  test("hanya admin yang dapat upload ke bucket media", async () => {
    const r = await receptionist.storage.from("public-media").upload(`hero/rls-test-${runId}-recep.png`, png, { contentType: "image/png" });
    assert.ok(r.error, "resepsionis seharusnya ditolak");
    const p = await patientA.storage.from("public-media").upload(`hero/rls-test-${runId}-recep.png`, png, { contentType: "image/png" });
    assert.ok(p.error, "pasien seharusnya ditolak");
    const a = await adminUser.storage.from("public-media").upload(`hero/rls-test-${runId}-admin.png`, png, { contentType: "image/png" });
    assert.ifError(a.error);
  });

  test("bucket menolak tipe file selain gambar", async () => {
    const { error } = await adminUser.storage.from("public-media").upload(`hero/rls-test-${runId}.html`, new TextEncoder().encode("<script>"), { contentType: "text/html" });
    assert.ok(error);
  });
});
