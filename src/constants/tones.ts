import type { CSSProperties } from "react";

/**
 * The inks and stocks of globals.css a whole screen can stand on, and the words that read on each: paper on an ink, ink
 * on a stock. Every public page opens on one of them. The header takes it up to the edge of the window, a menu shows it
 * as the page's leaf and the end of another page as the way there, so a colour already says where one is going.
 */
export const TONES = {
  moss: { ground: "var(--ground-moss)", words: "paper" },
  indigo: { ground: "var(--print-indigo)", words: "paper" },
  wine: { ground: "var(--ground-wine)", words: "paper" },
  brick: { ground: "var(--print-brick)", words: "paper" },
  coffee: { ground: "var(--print-coffee)", words: "paper" },
  slate: { ground: "var(--ground-slate)", words: "paper" },
  night: { ground: "var(--stock-ink)", words: "paper" },
  film: { ground: "var(--ground-film)", words: "paper" },
  /** The ink the visitor picked for their own print (home/tried-print.ts); each of the six carries paper words at 8.7:1. */
  tried: { ground: "var(--tried-ink)", words: "paper" },
  ochre: { ground: "var(--ground-ochre)", words: "ink" },
  pale: { ground: "var(--print-pale)", words: "ink" },
  kraft: { ground: "var(--stock-kraft)", words: "ink" },
  clear: { ground: "var(--stock-clear)", words: "ink" },
  paper: { ground: "var(--stock-paper)", words: "ink" },
  /** The white of a sheet that fills the window, in both themes. */
  white: { ground: "var(--stock-white)", words: "ink" },
} as const;

export type Tone = keyof typeof TONES;

export const isTone = (name: string | null | undefined): name is Tone =>
  Boolean(name && Object.hasOwn(TONES, name));

/** Spread on an element that stands on a tone: its ground, and the words, lines and links that read on it (globals.css). */
export function onTone(tone: Tone) {
  const { ground, words } = TONES[tone];
  return { "data-words": words, style: { "--tone": ground } as CSSProperties };
}
