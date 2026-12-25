/** How people group a Vietnamese number: a mobile one 4-3-3, a landline by its area code (Hà Nội, TP. HCM; elsewhere). */
const GROUPS = [
  /^(0\d{3})(\d{3})(\d{3})$/,
  /^(02[48])(\d{4})(\d{4})$/,
  /^(02\d{2})(\d{3})(\d{4})$/,
];

/**
 * A phone number as people read it: "+84911111110" / "84911111110" / "0911111110" → "0911 111 110", "02838251234" →
 * "028 3825 1234". Anything else (another country, words) stays as it came. Display only: what a form holds and what is
 * sent do not change. The back office writes mobile numbers the same way.
 */
export function formatPhone(raw: string): string {
  const compact = raw.replace(/[\s.\-()]/g, "");
  const national = compact.replace(/^\+?84/, "0");
  for (const groups of GROUPS) {
    const parts = groups.exec(national);
    if (parts) return parts.slice(1).join(" ");
  }
  return raw;
}
