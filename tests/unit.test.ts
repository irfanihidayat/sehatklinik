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
