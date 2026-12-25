/**
 * Initials of a name for an avatar: "Công ty CP Trà Sữa Mây" → "CM", "Nam" → "N", "" → "". A note in brackets at the
 * end is not part of the name: "Lê Văn Sáng (demo)" → "LS".
 */
export function initialsOf(name: string): string {
  const words = name
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "";
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}
