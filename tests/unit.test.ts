/**
 * Unit test logika murni (tanpa database / Next.js).
 *   npm run test:unit
 */
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { parseContent, toPageContent } from "../src/features/cms/content.ts";
import { detectImageType } from "../src/features/cms/media.ts";
import { heroSchema, mediaPathSchema, readSetting } from "../src/features/cms/settings.ts";
import { safeNextPath } from "../src/lib/auth/roles.ts";
import { buildCsv, csvCell } from "../src/lib/csv.ts";

describe("parseContent", () => {
  test("heading, paragraf, dan daftar", () => {
    assert.deepEqual(parseContent("## Judul\nBaris satu\nbaris dua\n\n- a\n- b\n### Sub"), [
      { type: "heading", level: 2, text: "Judul" },
      { type: "paragraph", text: "Baris satu\nbaris dua" },
      { type: "list", items: ["a", "b"] },
      { type: "heading", level: 3, text: "Sub" },
    ]);
  });

  test("HTML/skrip tetap berupa teks biasa (tidak pernah menjadi elemen)", () => {
    const blocks = parseContent('<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">');
    assert.deepEqual(blocks, [
      { type: "paragraph", text: "<script>alert(1)</script>" },
      { type: "paragraph", text: '<img src=x onerror="alert(1)">' },
    ]);
    assert.ok(blocks.every((b) => b.type !== "list" && b.type !== "heading"));
  });

  test("konten kosong & CRLF", () => {
    assert.deepEqual(parseContent(""), []);
    assert.deepEqual(parseContent("a\r\n\r\nb"), [
      { type: "paragraph", text: "a" },
      { type: "paragraph", text: "b" },
    ]);
  });

  test("toPageContent menolak bentuk tak dikenal", () => {
    assert.deepEqual(toPageContent(null), { version: 1, source: "" });
    assert.deepEqual(toPageContent({ source: 5 }), { version: 1, source: "" });
    assert.deepEqual(toPageContent({ source: "x" }), { version: 1, source: "x" });
  });
});

describe("detectImageType", () => {
  const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(16).fill(0)]);
  test("mengenali JPG/PNG/WebP dari magic bytes", () => {
    assert.equal(detectImageType(bytes(0xff, 0xd8, 0xff))?.ext, "jpg");
    assert.equal(detectImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))?.ext, "png");
    const webp = new Uint8Array(16);
    webp.set([..."RIFF"].map((c) => c.charCodeAt(0)), 0);
    webp.set([..."WEBP"].map((c) => c.charCodeAt(0)), 8);
    assert.equal(detectImageType(webp)?.ext, "webp");
  });
  test("menolak SVG/HTML yang menyamar sebagai gambar", () => {
    assert.equal(detectImageType(new TextEncoder().encode("<svg onload=alert(1)>")), null);
    assert.equal(detectImageType(new TextEncoder().encode("<html>")), null);
  });
});

describe("settings", () => {
  test("path media menolak traversal & ekstensi lain", () => {
    assert.ok(mediaPathSchema.safeParse("hero/abc-123.webp").success);
    for (const bad of ["../secret.png", "hero/../../x.png", "hero/a.svg", "/hero/a.png", "a.png"]) {
      assert.equal(mediaPathSchema.safeParse(bad).success, false, bad);
    }
  });
  test("hero dengan gambar wajib alt text", () => {
    assert.equal(heroSchema.safeParse({ title: "x", subtitle: "", imagePath: "hero/a.png", imageAlt: "" }).success, false);
    assert.equal(heroSchema.safeParse({ title: "x", subtitle: "", imagePath: "hero/a.png", imageAlt: "Ruang tunggu" }).success, true);
  });
  test("readSetting jatuh ke default bila data rusak", () => {
    assert.equal(readSetting("clinic.profile", { name: 123 }).name, "SehatinYuk");
  });
});

describe("safeNextPath (open redirect)", () => {
  test("hanya path internal", () => {
    assert.equal(safeNextPath("/admin/cms"), "/admin/cms");
    assert.equal(safeNextPath("/booking?layanan=a&dokter=b"), "/booking?layanan=a&dokter=b");
    for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "evil", null, 5, "/\t/evil.com", "/\n/evil.com", "/\r//evil.com"]) {
      assert.equal(safeNextPath(bad), null, String(bad));
    }
  });
});

// ---------------------------------------------------------------------------
// Jadwal (Fase 4)
// ---------------------------------------------------------------------------
import { findOverlap, isRealDate, todayInClinic, toMinutes, type WeeklyBlock } from "../src/features/schedules/logic.ts";
import { exceptionSchema, scheduleSchema, serviceSchema } from "../src/features/catalog/schemas.ts";

const block = (over: Partial<WeeklyBlock>): WeeklyBlock => ({
  day_of_week: 1, start_time: "08:00", end_time: "12:00", is_active: true, effective_from: null, effective_until: null, ...over,
});

describe("findOverlap", () => {
  const existing = [block({ id: "a" })];
  test("bentrok pada hari & jam yang beririsan", () => {
    assert.equal(findOverlap(block({ start_time: "11:30", end_time: "13:00" }), existing)?.id, "a");
  });
  test("berbatasan tepat tidak bentrok", () => {
    assert.equal(findOverlap(block({ start_time: "12:00", end_time: "16:00" }), existing), undefined);
  });
  test("hari berbeda / blok nonaktif tidak bentrok", () => {
    assert.equal(findOverlap(block({ day_of_week: 2 }), existing), undefined);
    assert.equal(findOverlap(block({}), [block({ id: "b", is_active: false })]), undefined);
  });
  test("periode berlaku yang tidak beririsan tidak bentrok", () => {
    const old = [block({ id: "x", effective_until: "2026-12-31" })];
    assert.equal(findOverlap(block({ effective_from: "2027-01-01" }), old), undefined);
    assert.equal(findOverlap(block({ effective_from: "2026-12-31" }), old)?.id, "x");
  });
  test("mengubah blok yang sama tidak dianggap bentrok dengan dirinya", () => {
    assert.equal(findOverlap(block({ id: "a" }), existing), undefined);
  });
});

describe("validasi jadwal", () => {
  const base = { dayOfWeek: "1", startTime: "08:00", endTime: "12:00", slotIntervalMinutes: "30", effectiveFrom: "", effectiveUntil: "" };
  test("jadwal valid", () => assert.ok(scheduleSchema.safeParse(base).success));
  test("jam selesai sebelum jam mulai ditolak", () => assert.equal(scheduleSchema.safeParse({ ...base, endTime: "07:00" }).success, false));
  test("rentang lebih pendek dari interval ditolak", () => {
    assert.equal(scheduleSchema.safeParse({ ...base, endTime: "08:20" }).success, false);
  });
  test("interval di luar batas & jam tidak valid ditolak", () => {
    assert.equal(scheduleSchema.safeParse({ ...base, slotIntervalMinutes: "2" }).success, false);
    assert.equal(scheduleSchema.safeParse({ ...base, startTime: "25:00" }).success, false);
    assert.equal(scheduleSchema.safeParse({ ...base, dayOfWeek: "7" }).success, false);
  });
  test("periode berlaku terbalik ditolak", () => {
    assert.equal(scheduleSchema.safeParse({ ...base, effectiveFrom: "2027-02-01", effectiveUntil: "2027-01-01" }).success, false);
  });
  test("pengecualian: jam wajib untuk tutup sebagian / jam khusus", () => {
    const e = { date: "2027-01-05", startTime: "", endTime: "", reason: "" };
    assert.ok(exceptionSchema.safeParse({ ...e, kind: "CLOSED_ALL_DAY" }).success);
    assert.equal(exceptionSchema.safeParse({ ...e, kind: "SPECIAL_HOURS" }).success, false);
    assert.ok(exceptionSchema.safeParse({ ...e, kind: "CLOSED_HOURS", startTime: "10:00", endTime: "11:00" }).success);
    assert.equal(exceptionSchema.safeParse({ ...e, kind: "CLOSED_HOURS", startTime: "11:00", endTime: "10:00" }).success, false);
  });
  test("tarif & durasi layanan", () => {
    const s = { name: "x", slug: "x", description: "", durationMinutes: "30", price: "150000", sortOrder: "0" };
    assert.ok(serviceSchema.safeParse(s).success);
    assert.equal(serviceSchema.safeParse({ ...s, price: "-1" }).success, false);
    assert.equal(serviceSchema.safeParse({ ...s, price: "1500.5" }).success, false);
    assert.equal(serviceSchema.safeParse({ ...s, durationMinutes: "0" }).success, false);
  });
});

describe("tanggal & zona waktu", () => {
  test("isRealDate menolak tanggal tidak ada", () => {
    assert.ok(isRealDate("2028-02-29"));
    assert.equal(isRealDate("2027-02-29"), false);
    assert.equal(isRealDate("2027-13-01"), false);
    assert.equal(isRealDate("01/02/2027"), false);
  });
  test("todayInClinic memakai WIB di sekitar tengah malam", () => {
    // 2027-01-05 16:59 UTC = 23:59 WIB (masih tanggal 5); 17:00 UTC = 00:00 WIB tanggal 6
    assert.equal(todayInClinic(new Date("2027-01-05T16:59:00Z")), "2027-01-05");
    assert.equal(todayInClinic(new Date("2027-01-05T17:00:00Z")), "2027-01-06");
  });
  test("toMinutes", () => {
    assert.equal(toMinutes("08:30"), 510);
    assert.equal(toMinutes("08:30:00"), 510);
  });
});

// ---------------------------------------------------------------------------
// Booking (Fase 5)
// ---------------------------------------------------------------------------
import { allowedActions, effectiveStatus, type BookingFacts } from "../src/features/bookings/permissions.ts";
import { allowedPaymentOptions, previewAmount } from "../src/features/bookings/payment-preview.ts";
import { clinicDateOf, clinicTimeOf, dateRange, ISO_WITH_OFFSET } from "../src/features/bookings/time.ts";
import { createBookingSchema } from "../src/features/bookings/schemas.ts";

const now = new Date("2027-01-05T03:00:00Z"); // 10:00 WIB
const rules = { allowPatientCancel: true, allowPatientReschedule: true, cancelBeforeMinutes: 720, rescheduleLimit: 1 };
const facts = (o: Partial<BookingFacts>): BookingFacts => ({
  status: "CONFIRMED", appointmentStart: "2027-01-07T02:00:00Z", expiresAt: null, rescheduleCount: 0,
  appointmentDate: "2027-01-07", today: "2027-01-05", isAssignedDoctor: false, ...o,
});

describe("aksi booking per role", () => {
  test("pasien: boleh batal & reschedule sebelum batas waktu", () => {
    const a = allowedActions("PATIENT", facts({}), rules, now);
    assert.equal(a.canCancel, true);
    assert.equal(a.canReschedule, true);
    assert.deepEqual(a.transitions, []);
  });
  test("pasien: lewat batas 12 jam → tidak boleh batal confirmed / reschedule", () => {
    const a = allowedActions("PATIENT", facts({ appointmentStart: "2027-01-05T10:00:00Z" }), rules, now);
    assert.equal(a.canCancel, false);
    assert.equal(a.canReschedule, false);
  });
  test("pasien: batas reschedule tercapai; aturan klinik menonaktifkan pembatalan", () => {
    assert.equal(allowedActions("PATIENT", facts({ rescheduleCount: 1 }), rules, now).canReschedule, false);
    assert.equal(allowedActions("PATIENT", facts({}), { ...rules, allowPatientCancel: false }, now).canCancel, false);
  });
  test("pending yang lewat expires_at tampil sebagai EXPIRED tanpa aksi", () => {
    const f = facts({ status: "PENDING_PAYMENT", expiresAt: "2027-01-05T02:59:00Z" });
    assert.equal(effectiveStatus(f.status, f.expiresAt, now), "EXPIRED");
    const a = allowedActions("PATIENT", f, rules, now);
    assert.equal(a.canCancel || a.canReschedule, false);
  });
  test("staf: check-in hanya di hari H, no-show hanya setelah jam mulai", () => {
    assert.deepEqual(allowedActions("RECEPTIONIST", facts({}), rules, now).transitions, []);
    const todayFacts = facts({ appointmentDate: "2027-01-05", appointmentStart: "2027-01-05T04:00:00Z" });
    assert.deepEqual(allowedActions("RECEPTIONIST", todayFacts, rules, now).transitions, ["CHECKED_IN"]);
    const past = facts({ appointmentDate: "2027-01-05", appointmentStart: "2027-01-05T02:00:00Z" });
    assert.deepEqual(allowedActions("ADMIN", past, rules, now).transitions, ["CHECKED_IN", "NO_SHOW"]);
  });
  test("dokter: hanya untuk appointment miliknya, hanya mulai/selesai", () => {
    assert.deepEqual(allowedActions("DOCTOR", facts({ status: "CHECKED_IN", isAssignedDoctor: true }), rules, now).transitions, ["IN_PROGRESS"]);
    assert.deepEqual(allowedActions("DOCTOR", facts({ status: "CHECKED_IN" }), rules, now).transitions, []);
    const a = allowedActions("DOCTOR", facts({ status: "IN_PROGRESS", isAssignedDoctor: true }), rules, now);
    assert.deepEqual(a.transitions, ["COMPLETED"]);
    assert.equal(a.canCancel, false);
  });
  test("status akhir tidak punya aksi", () => {
    for (const status of ["COMPLETED", "CANCELLED", "NO_SHOW", "EXPIRED"] as const) {
      const a = allowedActions("ADMIN", facts({ status }), rules, now);
      assert.equal(a.canCancel || a.canReschedule || a.transitions.length > 0, false, status);
    }
  });
});

describe("pratinjau pembayaran (cermin SQL)", () => {
  test("opsi per mode", () => {
    assert.deepEqual(allowedPaymentOptions("FULL_OR_DEPOSIT", false), ["FULL", "DEPOSIT"]);
    assert.deepEqual(allowedPaymentOptions("FULL", true), ["FULL", "ONSITE"]);
    assert.deepEqual(allowedPaymentOptions("ONSITE", true), ["ONSITE"]);
    assert.deepEqual(allowedPaymentOptions("DEPOSIT_FIXED", false), ["DEPOSIT"]);
  });
  test("nominal DP", () => {
    const r = { paymentMode: "FULL_OR_DEPOSIT", depositType: "PERCENTAGE" as const, depositValue: 50 };
    assert.equal(previewAmount("DEPOSIT", 200000, r), 100000);
    assert.equal(previewAmount("FULL", 200000, r), 200000);
    assert.equal(previewAmount("DEPOSIT", 30000, { paymentMode: "DEPOSIT_FIXED", depositType: "PERCENTAGE", depositValue: 50000 }), 30000);
  });
});

describe("waktu booking (WIB)", () => {
  test("tanggal & jam klinik untuk instant UTC di sekitar tengah malam", () => {
    assert.equal(clinicDateOf("2027-01-05T16:59:00Z"), "2027-01-05");
    assert.equal(clinicDateOf("2027-01-05T17:00:00Z"), "2027-01-06");
    assert.equal(clinicTimeOf("2027-01-05T01:30:00Z"), "08.30");
  });
  test("dateRange melewati batas bulan & tahun", () => {
    assert.deepEqual(dateRange("2026-12-30", 4), ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });
  test("waktu booking wajib berzona eksplisit", () => {
    assert.ok(ISO_WITH_OFFSET.test("2027-01-05T01:30:00+00:00"));
    assert.ok(ISO_WITH_OFFSET.test("2027-01-05T08:30:00+07:00"));
    assert.equal(ISO_WITH_OFFSET.test("2027-01-05T08:30:00"), false);
    assert.equal(ISO_WITH_OFFSET.test("05/01/2027 08:30"), false);
    const base = { serviceId: "00000000-0000-4000-8000-000000000001", doctorId: "00000000-0000-4000-8000-000000000002", paymentOption: "FULL", notes: "" };
    assert.equal(createBookingSchema.safeParse({ ...base, start: "2027-01-05T08:30:00" }).success, false);
    assert.ok(createBookingSchema.safeParse({ ...base, start: "2027-01-05T01:30:00+00:00" }).success);
  });
});

// ---------------------------------------------------------------------------
// Midtrans (Fase 6)
// ---------------------------------------------------------------------------
import { computeSignature, eventKey, ORDER_ID_RE, parseAmount, redactPayload, verifySignature } from "../src/server/integrations/payment/midtrans-core.ts";

describe("Midtrans: signature & payload", () => {
  const key = "SB-Mid-server-TESTKEY";
  const base = { order_id: "SK261201-ABCDEF-1", status_code: "200", gross_amount: "150000.00", transaction_status: "settlement" };
  const signed = { ...base, signature_key: computeSignature(base.order_id, base.status_code, base.gross_amount, key) };

  test("signature valid diterima", () => assert.equal(verifySignature(signed, key), true));
  test("signature ditolak bila field diubah (nominal/order/status code) atau key salah", () => {
    assert.equal(verifySignature({ ...signed, gross_amount: "1.00" }, key), false);
    assert.equal(verifySignature({ ...signed, order_id: "SK261201-ABCDEF-2" }, key), false);
    assert.equal(verifySignature({ ...signed, status_code: "201" }, key), false);
    assert.equal(verifySignature(signed, "SB-Mid-server-OTHER"), false);
  });
  test("gross_amount dipakai persis seperti dikirim (\"150000.00\" ≠ \"150000\")", () => {
    assert.equal(verifySignature({ ...signed, gross_amount: "150000" }, key), false);
  });
  test("signature kosong/format salah ditolak tanpa exception", () => {
    for (const sig of [undefined, "", "abc", "z".repeat(128), 123]) {
      assert.equal(verifySignature({ ...base, signature_key: sig }, key), false);
    }
  });
  test("redaksi membuang signature & data instrumen", () => {
    const r = redactPayload({ ...signed, masked_card: "4811-1114", va_numbers: [{ va_number: "123" }] } as never);
    assert.equal("signature_key" in r, false);
    assert.equal("masked_card" in r, false);
    assert.equal(r.order_id, base.order_id);
  });
  test("kunci idempotensi stabil per transaksi+status", () => {
    const a = eventKey({ ...base, transaction_id: "t1" });
    assert.equal(a, eventKey({ ...base, transaction_id: "t1" }));
    assert.notEqual(a, eventKey({ ...base, transaction_id: "t1", transaction_status: "pending", status_code: "201" }));
  });
  test("parseAmount & format order ID", () => {
    assert.equal(parseAmount("150000.00"), 150000);
    assert.ok(Number.isNaN(parseAmount("1e5")));
    assert.ok(ORDER_ID_RE.test("SK261201-ABCDEF-1"));
    assert.equal(ORDER_ID_RE.test("../etc"), false);
  });
});

// ---------------------------------------------------------------------------
// WhatsApp (Fase 7)
// ---------------------------------------------------------------------------
import { extractVariables, renderTemplate, SAMPLE_VALUES, validateTemplate } from "../src/features/notifications/template.ts";
import { normalizePhone } from "../src/features/notifications/phone.ts";

describe("template WhatsApp", () => {
  test("hanya variabel terdaftar yang diizinkan", () => {
    assert.deepEqual(validateTemplate("Halo {{patient_name}}, kode {{booking_code}}"), []);
    assert.match(validateTemplate("Halo {{patient_name}} {{diagnosis}}").join(), /diagnosis/);
    assert.match(validateTemplate("Halo {{patient_name").join(), /tidak ditutup/);
    assert.match(validateTemplate("   ").join(), /wajib/);
    assert.match(validateTemplate("x".repeat(1001)).join(), /Maksimal/);
  });
  test("render mengganti variabel, mengabaikan spasi di dalam kurung", () => {
    assert.equal(renderTemplate("Hai {{ patient_name }}!", SAMPLE_VALUES), "Hai Budi Santoso!");
    assert.deepEqual(extractVariables("{{a}} {{b}} {{a}}"), ["a", "b"]);
  });
  test("nilai variabel dibersihkan (tanpa kontrol/baris baru, panjang dibatasi) dan tidak dievaluasi", () => {
    const out = renderTemplate("{{patient_name}}", { ...SAMPLE_VALUES, patient_name: "A\nB\u0000C ${process.exit()} {{booking_code}}" });
    assert.equal(out, "A B C ${process.exit()} {{booking_code}}", "nilai tidak di-render ulang sebagai template");
    assert.equal(renderTemplate("{{clinic_name}}", { ...SAMPLE_VALUES, clinic_name: "x".repeat(500) }).length, 200);
  });
  test("normalisasi nomor", () => {
    assert.equal(normalizePhone("0812-3456-7890"), "6281234567890");
    assert.equal(normalizePhone("+6281234567890"), "6281234567890");
    assert.equal(normalizePhone("123"), null);
  });
});

// ---------------------------------------------------------------------------
// Aturan klinik (Fase 8)
// ---------------------------------------------------------------------------
import { bookingRulesSchema, cancellationRulesSchema, changedKeys, paymentRulesSchema } from "../src/features/rules/schemas.ts";
import { localizePath, splitLocale } from "../src/i18n/config.ts";
import { tr } from "../src/i18n/content.ts";
import { id } from "../src/i18n/dictionaries/id.ts";
import { en } from "../src/i18n/dictionaries/en.ts";

describe("validasi aturan klinik", () => {
  const booking = { booking_enabled: "on", min_advance_minutes: "120", max_advance_days: "30", default_slot_interval_minutes: "30", pending_payment_expiry_minutes: "30" };
  test("form valid; checkbox tidak dicentang = false", () => {
    const ok = bookingRulesSchema.safeParse(booking);
    assert.ok(ok.success);
    assert.equal(ok.data.booking_enabled, true);
    const unchecked: Partial<typeof booking> = { ...booking };
    delete unchecked.booking_enabled; // checkbox tidak dicentang → field tidak terkirim
    assert.equal(bookingRulesSchema.parse(unchecked).booking_enabled, false);
  });
  test("batas nilai & bilangan bulat", () => {
    for (const bad of [{ max_advance_days: "0" }, { max_advance_days: "400" }, { pending_payment_expiry_minutes: "2" }, { min_advance_minutes: "1.5" }, { default_slot_interval_minutes: "abc" }]) {
      assert.equal(bookingRulesSchema.safeParse({ ...booking, ...bad }).success, false, JSON.stringify(bad));
    }
  });
  test("jarak minimal harus lebih kecil dari rentang booking", () => {
    assert.equal(bookingRulesSchema.safeParse({ ...booking, max_advance_days: "1", min_advance_minutes: "1440" }).success, false);
  });
  test("DP persentase maksimal 100; nominal tetap boleh besar; mode tidak dikenal ditolak", () => {
    const pay = { payment_mode: "FULL_OR_DEPOSIT", deposit_type: "PERCENTAGE", deposit_value: "150" };
    assert.equal(paymentRulesSchema.safeParse(pay).success, false);
    assert.ok(paymentRulesSchema.safeParse({ ...pay, deposit_type: "FIXED", deposit_value: "150000" }).success);
    assert.equal(paymentRulesSchema.safeParse({ ...pay, payment_mode: "DEPOSIT_PERCENTAGE", deposit_type: "FIXED", deposit_value: "150000" }).success, false, "mode DP persentase memakai jenis persentase");
    assert.ok(paymentRulesSchema.safeParse({ ...pay, payment_mode: "FULL", deposit_value: "150" }).success, "DP tidak dipakai di mode FULL");
    assert.equal(paymentRulesSchema.safeParse({ ...pay, payment_mode: "FREE" }).success, false);
  });
  test("pembatalan & changedKeys", () => {
    assert.equal(cancellationRulesSchema.safeParse({ cancel_before_minutes: "-1", reschedule_limit: "1" }).success, false);
    assert.deepEqual(changedKeys({ a: 1, b: true, c: "X" }, { a: 1, b: false, c: "X" }), ["b"]);
  });
});

describe("CSV ekspor", () => {
  test("kutip koma, tanda kutip, dan baris baru", () => {
    assert.equal(csvCell("biasa"), "biasa");
    assert.equal(csvCell("a,b"), '"a,b"');
    assert.equal(csvCell('kata "kutip"'), '"kata ""kutip"""');
    assert.equal(csvCell("baris\nbaru"), '"baris\nbaru"');
  });

  test("netralkan formula spreadsheet", () => {
    for (const v of ["=1+1", "+62812", "-5", "@SUM(A1)", "\tx", "\rx"]) assert.ok(csvCell(v).replace(/^"/, "").startsWith("'"), v);
    assert.equal(csvCell("=HYPERLINK(\"x\")"), "'=HYPERLINK(\"x\")".replace(/"/g, '""').replace(/^/, '"') + '"');
    assert.equal(csvCell("aman=1"), "aman=1");
  });

  test("BOM UTF-8 dan CRLF", () => {
    assert.equal(buildCsv(["Nama", "Kota"], [["Budi", "Jakarta, DKI"]]), '\uFEFFNama,Kota\r\nBudi,"Jakarta, DKI"\r\n');
  });
});

describe("i18n: routing bahasa", () => {
  test("localizePath menambah prefix /en dan tidak mengubah Bahasa Indonesia", () => {
    assert.equal(localizePath("en", "/layanan"), "/en/layanan");
    assert.equal(localizePath("en", "/"), "/en");
    assert.equal(localizePath("en", "/booking?layanan=a#x"), "/en/booking?layanan=a#x");
    assert.equal(localizePath("id", "/layanan"), "/layanan");
    assert.equal(localizePath("id", "/en/layanan"), "/layanan");
    assert.equal(localizePath("en", "/en/layanan"), "/en/layanan"); // idempoten
  });
  test("panel staf, route handler, dan URL eksternal tidak diberi prefix", () => {
    assert.equal(localizePath("en", "/admin/bookings"), "/admin/bookings");
    assert.equal(localizePath("en", "/auth/google?next=/x"), "/auth/google?next=/x");
    assert.equal(localizePath("en", "https://wa.me/62"), "https://wa.me/62");
    assert.equal(localizePath("en", "//evil.com"), "//evil.com");
  });
  test("splitLocale memisahkan prefix bahasa (termasuk rewrite internal /id)", () => {
    assert.deepEqual(splitLocale("/en/dokter/1"), { locale: "en", path: "/dokter/1" });
    assert.deepEqual(splitLocale("/en"), { locale: "en", path: "/" });
    assert.deepEqual(splitLocale("/id/faq"), { locale: "id", path: "/faq" });
    assert.deepEqual(splitLocale("/entah"), { locale: "id", path: "/entah" });
  });
  test("tr memakai kolom _en bila terisi, selain itu teks Indonesia", () => {
    const row = { name: "Konsultasi", name_en: "Consultation", description: "Deskripsi", description_en: "  " };
    assert.equal(tr("en", row, "name"), "Consultation");
    assert.equal(tr("en", row, "description"), "Deskripsi");
    assert.equal(tr("id", row, "name"), "Konsultasi");
  });
  test("kamus English memiliki semua kunci kamus Indonesia", () => {
    const keys = (o: object, p = ""): string[] =>
      Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
    assert.deepEqual(keys(en).sort(), keys(id).sort());
  });
});
