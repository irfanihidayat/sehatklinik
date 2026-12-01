/** +62812… / 0812… / 62812… → "62812…" (digit saja, berkode negara Indonesia bila diawali 0). */
export function normalizePhone(phone: string): string | null {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("0")) d = `62${d.slice(1)}`;
  return /^\d{9,15}$/.test(d) ? d : null;
}
