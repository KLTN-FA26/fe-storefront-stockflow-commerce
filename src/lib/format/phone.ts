/**
 * A phone number as people read it: "+84911111110" / "84911111110" / "0911111110" → "0911 111 110" (a 10-digit mobile
 * number, 4-3-3). Anything else (a landline, another country, words) stays as it came. Display only: what a form holds
 * and what is sent do not change. The back office writes phones the same way.
 */
export function formatPhone(raw: string): string {
  const compact = raw.replace(/[\s.\-()]/g, "");
  const national = compact.replace(/^\+?84/, "0");
  if (!/^0\d{9}$/.test(national)) return raw;
  return `${national.slice(0, 4)} ${national.slice(4, 7)} ${national.slice(7)}`;
}
