import type { Hex } from "./schema";

/** The sRGB channel of `#RRGGBB` at `from`, linearised (WCAG 2.x). */
function linearChannel(hex: Hex, from: number): number {
  const c = Number.parseInt(hex.slice(from, from + 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG 2.x: 0 for black, 1 for white. */
export function relativeLuminance(hex: Hex): number {
  return (
    0.2126 * linearChannel(hex, 1) + 0.7152 * linearChannel(hex, 3) + 0.0722 * linearChannel(hex, 5)
  );
}
