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
    assert.equal(readSetting("clinic.profile", { name: 123 }).name, "SehatKlinik");
  });
});

describe("safeNextPath (open redirect)", () => {
  test("hanya path internal", () => {
    assert.equal(safeNextPath("/admin/cms"), "/admin/cms");
    for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "evil", null, 5]) {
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
