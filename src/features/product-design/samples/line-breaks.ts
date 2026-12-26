/** What people put between two things on one line; at the end of a line it says nothing. */
const SEPARATORS = new Set(["·", "•", "|", "/", "-", "–", "—", "~", "*"]);
/** A line broken inside a phrase of such a list has to be this much shorter to be worth it. */
const INSIDE = 1.35;

/** Every way to cut `words` into `count` runs. */
function cuts(words: readonly string[], count: number): string[][][] {
  if (count === 1) return [[[...words]]];
  return Array.from({ length: words.length - count + 1 }, (_, i) => i + 1).flatMap((first) =>
    cuts(words.slice(first), count - 1).map((rest) => [words.slice(0, first), ...rest]),
  );
}

/** Past so many words the ways to cut them are too many to try; a name or a small line has fewer. */
const MAX_WORDS = 12;

const isSeparator = (word: string | undefined) => word !== undefined && SEPARATORS.has(word);

/** The runs as lines, without a separator the break has taken the place of; null where nothing else is left of one. */
function asLines(runs: readonly (readonly string[])[]): { lines: string[]; inside: number } | null {
  const lines: string[] = [];
  let inside = 0;
  for (const [i, run] of runs.entries()) {
    const opens = i > 0 && isSeparator(run[0]);
    const closes = i < runs.length - 1 && isSeparator(run.at(-1));
    const words = run.slice(opens ? 1 : 0, closes ? -1 : undefined);
    if (words.length === 0) return null;
    if (i > 0 && !opens && !isSeparator(runs[i - 1]?.at(-1))) inside++;
    lines.push(words.join(" "));
  }
  return { lines, inside };
}

/**
 * `text` on one line, on two, … up to `most`, each time broken at spaces so that its longest line is the shortest
 * it can be; "trà · bánh · kem" is broken between its things. A line break typed by the customer stays where it is:
 * then there is only their way.
 */
export function onLines(text: string, most: number, widthOf: (line: string) => number): string[][] {
  const own = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (own.length > 1) return [own];
  const words = (own[0] ?? "").split(/\s+/).filter(Boolean);
  if (words.length > MAX_WORDS) return [[words.join(" ")]];
  const isList = words.some(isSeparator);
  const ways: string[][] = [];
  for (let count = 1; count <= Math.min(most, words.length); count++) {
    let best: { lines: string[]; width: number } | null = null;
    for (const runs of cuts(words, count)) {
      const broken = asLines(runs);
      if (!broken) continue;
      const widest = Math.max(...broken.lines.map(widthOf));
      const width = isList && broken.inside > 0 ? widest * INSIDE : widest;
      if (!best || width < best.width) best = { lines: broken.lines, width };
    }
    if (best) ways.push(best.lines);
  }
  return ways;
}
