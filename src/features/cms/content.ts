/**
 * Format konten CMS: teks biasa dengan penanda sederhana, TANPA HTML.
 *
 *   ## Judul bagian        → heading level 2
 *   ### Sub judul          → heading level 3
 *   - item                 → daftar
 *   baris kosong           → pemisah paragraf
 *
 * Hasil parse dirender sebagai elemen React (teks otomatis di-escape), sehingga
 * tag HTML/skrip yang diketik admin tampil sebagai teks biasa — tidak pernah dieksekusi.
 */
export type ContentBlock =
  | { type: "heading"; level: 2 | 3; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] };

export type PageContent = { version: 1; source: string };

export const MAX_CONTENT_LENGTH = 50_000;

export function toPageContent(value: unknown): PageContent {
  if (value && typeof value === "object" && "source" in value && typeof value.source === "string") {
    return { version: 1, source: value.source };
  }
  return { version: 1, source: "" };
}

export function parseContent(source: string): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ type: "paragraph", text: paragraph.join("\n") });
    paragraph = [];
  };
  const flushList = () => {
    if (list.length) blocks.push({ type: "list", items: list });
    list = [];
  };

  for (const raw of source.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
    } else if (trimmed.startsWith("### ")) {
      flushParagraph(); flushList();
      blocks.push({ type: "heading", level: 3, text: trimmed.slice(4).trim() });
    } else if (trimmed.startsWith("## ")) {
      flushParagraph(); flushList();
      blocks.push({ type: "heading", level: 2, text: trimmed.slice(3).trim() });
    } else if (/^[-*] /.test(trimmed)) {
      flushParagraph();
      list.push(trimmed.slice(2).trim());
    } else {
      flushList();
      paragraph.push(trimmed);
    }
  }
  flushParagraph();
  flushList();
  return blocks;
}
