import { layoutText } from "../engine/render/text-layout";
import type { FontRegistry, TextMeasurer } from "../engine/render/fonts";
import type { TextElement } from "../engine/document/schema";
import { mmToPt } from "../engine/geometry/units";

/**
 * How the words of a sample are set. `cap` is how high a capital is and `pitch` how far apart lines stand, in shares of
 * the size; `cap` is read off the font files, as a canvas measures a line's whole box and not its letters. `pitch`
 * leaves room for the marks of Vietnamese capitals.
 */
export type Typeface = {
  code: string;
  bold: boolean;
  upper: boolean;
  cap: number;
  pitch: number;
};

const face = (code: string, cap: number, pitch: number, how: Partial<Typeface> = {}): Typeface => ({
  code,
  cap,
  pitch,
  bold: false,
  upper: false,
  ...how,
});

export const FACES = {
  sans: face("be-vietnam-pro", 0.74, 1.22, { bold: true }),
  block: face("bungee", 0.72, 1.2, { upper: true }),
  slab: face("alfa-slab-one", 0.78, 1.18, { upper: true }),
  narrow: face("oswald", 0.81, 1.22, { bold: true, upper: true }),
  elegant: face("yeseva-one", 0.7, 1.16),
  bookish: face("playfair-display", 0.71, 1.2, { bold: true }),
  friendly: face("mali", 0.72, 1.18, { bold: true }),
  round: face("pacifico", 0.88, 1.36),
  brush: face("lobster", 0.75, 1.16),
  script: face("dancing-script", 0.72, 1.12, { bold: true }),
} satisfies Record<string, Typeface>;

/** `wanted` where the product may be set in it, else the first of the fonts it may be set in. */
export function usable(
  wanted: Typeface,
  allowed: readonly string[],
  fonts: FontRegistry,
): Typeface | null {
  const code = allowed.includes(wanted.code) ? wanted.code : allowed[0];
  if (code === undefined) return null;
  if (code === wanted.code) return wanted;
  const known = Object.values(FACES).find((other) => other.code === code) ?? FACES.sans;
  return { ...known, code, upper: wanted.upper, bold: fonts[code]?.bold ?? false };
}

export const setIn = ({ upper }: Typeface, words: string) =>
  upper ? words.toLocaleUpperCase("vi") : words;

/** The fields of a text element that make it look the way `face` says, `sizeMm` large. */
export const styleOf = ({ code, bold, pitch }: Typeface, sizeMm: number) =>
  ({
    fontCode: code,
    sizePt: mmToPt(sizeMm),
    bold,
    italic: false,
    align: "center",
    letterSpacingEm: 0,
    lineHeight: pitch,
  }) satisfies Partial<TextElement>;

const PROBE = {
  id: "",
  type: "text",
  name: "",
  hidden: false,
  locked: false,
  opacity: 1,
  placement: { u: 0, v: 0, rotationDeg: 0, scale: 1 },
  color: "#000000",
} as const;

/** How wide one line of words is, in shares of its size. */
export const lineWidth = (
  words: string,
  how: Typeface,
  { fonts, measure }: { fonts: FontRegistry; measure: TextMeasurer },
): number => layoutText({ ...PROBE, ...styleOf(how, 1), content: words }, fonts, measure).widthMm;
