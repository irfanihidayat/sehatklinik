/** Pembuat CSV murni (tanpa dependensi) untuk ekspor sisi klien. */

/** Netralkan formula spreadsheet (CSV injection) lalu kutip sesuai RFC 4180. */
export function csvCell(value: string): string {
  let v = value;
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** Baris CSV dengan pemisah CRLF dan BOM UTF-8 (agar Excel membaca karakter non-ASCII). */
export function buildCsv(headers: string[], rows: string[][]): string {
  const lines = [headers, ...rows].map((r) => r.map(csvCell).join(","));
  return `﻿${lines.join("\r\n")}\r\n`;
}
