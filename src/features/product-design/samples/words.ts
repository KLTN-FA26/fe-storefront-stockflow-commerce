import { onLines } from "./line-breaks";
import type { Typeface } from "./typefaces";

// The words of a sample: a word group, the logo, the shop's name and a small line under one another, as large as
// the room they stand in lets them be. Nobody fills the name in twice the same way: "Phin" and "Tiệm bánh nhà bà
// ngoại" must both look as if the sample had been drawn for them.

/**
 * The room words have, in mm round its middle: `|x / half the width|^bulge + |y / half the height|^bulge ≤ 1`, so
 * with 2 it is an ellipse, and with Infinity a rectangle.
 */
export type Zone = { width: number; height: number; bulge: number };

export type WordsAsked = {
  name: string;
  line: string;
  /**
   * The word group: how high it is to its width, whether it is but a small picture over the name, and, where it is
   * made of letters, how wide it has to be for the smallest to be printed and may be before the largest is too large.
   */
  say: { ratio: number; isSmall: boolean; leastMm?: number; mostMm?: number } | null;
  /** The logo: the same, and how wide it can be before its pixels show. */
  logo: { ratio: number; mostMm: number } | null;
  face: Typeface;
  small: Typeface;
  /** The smallest letters that can be printed, as a size in mm. */
  leastMm: number;
  /** The largest a text may be. */
  mostMm: number;
  widthOf(words: string, face: Typeface): number;
};

/** All in mm, `y` and `baseline` down from the middle of the zone. */
export type SetPart =
  | { part: "say" | "logo"; widthMm: number; heightMm: number; y: number }
  /** `baseline` is that of its first line. */
  | { part: "name" | "line"; content: string; face: Typeface; sizeMm: number; baseline: number };

/** Everything below is in sizes of the name until it is known how large that is. */
const LOGO_SIDE = 2.5;
/** Under a word group, where the name is small, it is larger beside the name: it has to be seen. */
const LOGO_SIDE_UNDER_SAY = 3.2;
/**
 * A logo of few pixels is laid smaller, but not under this share of its size: past that the check says what is
 * wrong with it.
 */
const LEAST_LOGO = 0.5;
const GAP = { say: 0.95, logo: 0.62, line: 0.62 } as const;
/** What marks above a capital and tails below a letter reach past it. */
const MARKS = 0.24;
const TAILS = 0.2;
const LINE_SIZES = [0.44, 0.38, 0.32, 0.27, 0.22] as const;
const SAY_WIDTHS = [4, 5, 6, 7, 8.5, 10, 12, 14.5] as const;
/** A small picture is as large to the name as a logo, whatever its shape. */
const SMALL_SAY_SIDE = 2.2;
/** What of the zone's height the capitals of a short name may take. */
const MOST_OF_ZONE = 0.42;
/** The corners of a word group and of a logo are mostly empty. */
const CORNERS = 0.9;
const MAX_LINES = 3;

type Row = { half: number; top: number; bottom: number };
type Try = {
  name: string[];
  line: string[];
  lineSize: number;
  sayWidth: number;
  logoWidth: number;
};
type Stack = { rows: Row[]; parts: SetPart[]; height: number };

const reach = ({ width, height, bulge }: Zone, x: number, y: number) => {
  const [a, b] = [Math.abs(x) / (width / 2), Math.abs(y) / (height / 2)];
  return Number.isFinite(bulge) ? (a ** bulge + b ** bulge) ** (1 / bulge) : Math.max(a, b);
};

/** The parts one under another, the top of the first at 0. */
function stackOf(asked: WordsAsked, { name, line, lineSize, sayWidth, logoWidth }: Try): Stack {
  const { face, small, say, logo, widthOf } = asked;
  const rows: Row[] = [];
  const parts: SetPart[] = [];
  let y = 0;
  const picture = (part: "say" | "logo", width: number, ratio: number) => {
    const height = width * ratio;
    const spare = (height * (1 - CORNERS)) / 2;
    parts.push({ part, widthMm: width, heightMm: height, y: y + height / 2 });
    rows.push({ half: (width * CORNERS) / 2, top: y + spare, bottom: y + height - spare });
    y += height;
  };
  const text = (part: "name" | "line", lines: string[], how: Typeface, size: number) => {
    const baseline = y + how.cap * size;
    parts.push({ part, content: lines.join("\n"), face: how, sizeMm: size, baseline });
    lines.forEach((words, i) => {
      const at = baseline + i * how.pitch * size;
      rows.push({
        half: (widthOf(words, how) * size) / 2,
        top: at - (how.cap + (i === 0 ? MARKS : 0)) * size,
        bottom: at + (i === lines.length - 1 ? TAILS : 0) * size,
      });
    });
    y = baseline + (lines.length - 1) * how.pitch * size;
  };

  if (say !== null) picture("say", sayWidth, say.ratio);
  if (logo !== null) {
    if (say !== null) y += say.isSmall ? GAP.logo : GAP.say;
    picture("logo", logoWidth, logo.ratio);
  }
  if (name.length > 0) {
    if (parts.length > 0) y += logo !== null || say?.isSmall ? GAP.logo : GAP.say;
    text("name", name, face, 1);
  }
  if (line.length > 0) {
    if (parts.length > 0) y += GAP.line;
    text("line", line, small, lineSize);
  }
  return { rows, parts, height: y };
}

/** The most the stack can be scaled by, its middle on the zone's. */
function largest({ rows, height }: Stack, zone: Zone): number {
  const furthest = rows.flatMap(({ half, top, bottom }) => [
    reach(zone, half, top - height / 2),
    reach(zone, half, bottom - height / 2),
  ]);
  return 1 / Math.max(...furthest);
}

/** The stack of `wanted` as large as `zone` lets it be, its logo no wider than its pixels are good for. */
function asLarge(asked: WordsAsked, wanted: Try, zone: Zone, most: number) {
  const at = (logoWidth: number) => {
    const stack = stackOf(asked, { ...wanted, logoWidth });
    return { stack, logoWidth, by: Math.min(largest(stack, zone), most) };
  };
  let set = at(wanted.logoWidth);
  if (!asked.logo) return set;
  const wide = Math.max(asked.logo.mostMm, LEAST_LOGO * set.logoWidth * set.by);
  // A smaller logo leaves the words more room: they grow, and the logo with them.
  for (let i = 0; i < 4 && set.logoWidth * set.by > wide; i++) set = at(wide / set.by);
  return { ...set, by: Math.min(set.by, wide / set.logoWidth) };
}

const scaled = (part: SetPart, by: number, height: number): SetPart =>
  "heightMm" in part
    ? {
        ...part,
        widthMm: part.widthMm * by,
        heightMm: part.heightMm * by,
        y: (part.y - height / 2) * by,
      }
    : { ...part, sizeMm: part.sizeMm * by, baseline: (part.baseline - height / 2) * by };

/**
 * How good a stack looks that is scaled by `by`: large words first, then a small line that is neither tiny nor
 * wider than the name.
 */
function worth(asked: WordsAsked, { name, line, lineSize, sayWidth }: Try, by: number): number {
  const { say, logo, face, small, widthOf } = asked;
  const widest = (lines: string[], how: Typeface) =>
    Math.max(...lines.map((words) => widthOf(words, how)));
  const over =
    line.length > 0 && name.length > 0
      ? Math.min(1, widest(name, face) / (widest(line, small) * lineSize))
      : 1;
  const under = line.length > 0 ? (lineSize / LINE_SIZES[0]) ** 0.35 * over ** 0.3 : 1;
  // A word group is what the sample is about: the name grows only while the group stays large. To a logo it gives way.
  const main = say === null || say.isSmall ? by : sayWidth * by ** (logo === null ? 1.5 : 2.5);
  return main * under * 0.96 ** name.length * 0.9 ** line.length;
}

/** The words set in `zone`. The small line is left out where it could not be printed. */
export function setWords(asked: WordsAsked, zone: Zone): SetPart[] {
  const { name, line, say, logo, face, small, leastMm, mostMm, widthOf } = asked;
  const names = name ? onLines(name, MAX_LINES, (words) => widthOf(words, face)) : [[]];
  const lines = line ? onLines(line, MAX_LINES, (words) => widthOf(words, small)) : [[]];
  const isGroup = say !== null && !say.isSmall;
  const cap = isGroup ? Infinity : (MOST_OF_ZONE * zone.height) / face.cap;
  // As much area whatever its shape: a wide logo is not towered over by a square one.
  const logoSide = isGroup ? LOGO_SIDE_UNDER_SAY : LOGO_SIDE;
  const logoWidth = logo ? logoSide / Math.sqrt(logo.ratio) : 0;

  const sayWidths = isGroup ? SAY_WIDTHS : [say ? SMALL_SAY_SIDE / Math.sqrt(say.ratio) : 0];

  let best: { value: number; parts: SetPart[] } | null = null;
  for (const nameLines of names)
    for (const lineLines of lines)
      for (const lineSize of lineLines.length > 0 ? LINE_SIZES : [LINE_SIZES[0]])
        for (const sayWidth of sayWidths) {
          const attempt = { name: nameLines, line: lineLines, lineSize, sayWidth, logoWidth };
          const most = Math.min(
            mostMm,
            nameLines.length > 0 ? cap : Infinity,
            say?.mostMm !== undefined ? say.mostMm / sayWidth : Infinity,
          );
          const { stack, by } = asLarge(asked, attempt, zone, most);
          const smallest = Math.min(
            nameLines.length > 0 ? by : Infinity,
            lineLines.length > 0 ? by * lineSize : Infinity,
          );
          if (smallest < leastMm || sayWidth * by < (say?.leastMm ?? 0)) continue;
          const value = worth(asked, attempt, by);
          if (!best || value > best.value)
            best = { value, parts: stack.parts.map((part) => scaled(part, by, stack.height)) };
        }
  if (best) return best.parts;
  if (line) return setWords({ ...asked, line: "" }, zone);
  if (say?.leastMm) return setWords({ ...asked, say: null }, zone);
  // A name too long for so small a room: as small as it can be printed, and the customer sees that it is too long.
  const stack = stackOf(asked, {
    name: names.at(-1) ?? [],
    line: [],
    lineSize: 0,
    sayWidth: sayWidths[0] ?? 0,
    logoWidth,
  });
  return stack.parts.map((part) => scaled(part, leastMm, stack.height));
}
