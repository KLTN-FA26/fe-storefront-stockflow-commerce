import { getSampleDrawing, type SampleDrawing } from "../api-samples";
import type { LibraryDrawing } from "../engine/document/schema";
import { readLabel } from "./labels";
import type { Ink } from "./palettes";
import type { Zone } from "./words";

/** A drawing a sample is made of, as far as it is known before its outlines are fetched. */
export type Art = {
  /** SHA-256 of the outlines: the key a document names them by. */
  key: string;
  name: string;
  /** How high it is to its width: which samples a product can have hangs on it. */
  ratio: number;
  /** What each of its colours is. */
  inks: readonly Ink[];
  /** The room for words in it, in shares of its width. */
  room?: Zone;
};

/** `isGround`: its first shape covers all of it, so whatever comes after lies on that one's colour. */
export type SampleArt = { key: string; drawing: LibraryDrawing; isGround: boolean };

/** Drawings by key. */
export type ArtBook = ReadonlyMap<string, SampleArt>;

/** The sides of a drawing are kept to a ten-thousandth of its long one, so its ratio is known to about this. */
const RATIO_ERROR = 6e-5;

/** How high a drawing is to its width: the plainest number its sides, rounded as they are kept, can have come from. */
export function ratioOf({ width, height }: { width: number; height: number }): number {
  const ratio = height / width;
  const plain = [1, 2, 3].map((digits) => Number(ratio.toFixed(digits)));
  return plain.find((one) => Math.abs(one - ratio) <= RATIO_ERROR) ?? Number(ratio.toFixed(4));
}

/** Whether the first shape is the whole box: straight lines round as much as there is. */
function hasGround({ width, height, shapes: [first] }: SampleDrawing): boolean {
  if (!first || /[^MLZ\d\s.-]/.test(first.d) || (first.d.match(/M/g) ?? []).length !== 1)
    return false;
  const at = (first.d.match(/-?[\d.]+/g) ?? []).map(Number);
  let twice = 0;
  for (let i = 0; i < at.length; i += 2) {
    const [x = 0, y = 0] = at.slice(i, i + 2);
    const [nextX = at[0] ?? 0, nextY = at[1] ?? 0] = at.slice(i + 2, i + 4);
    twice += x * nextY - nextX * y;
  }
  return Math.abs(twice) / 2 > 0.999 * width * height;
}

/** The outlines read so far, by where they came from: what the back office is only trying out is not the library's. */
const known = new WeakMap<typeof getSampleDrawing, Map<string, Promise<SampleDrawing>>>();

/** The outlines under `key`, fetched once; those that could not be are tried again the next time they are asked for. */
function readDrawing(key: string, fetch: typeof getSampleDrawing): Promise<SampleDrawing> {
  const reads = known.get(fetch) ?? new Map<string, Promise<SampleDrawing>>();
  known.set(fetch, reads);
  const before = reads.get(key);
  if (before) return before;
  const read = readLabel(key) ?? fetch(key);
  reads.set(key, read);
  read.catch(() => reads.delete(key));
  return read;
}

/** The drawings `arts`, their outlines from where `fetch` gets them. */
export async function readArts(arts: Iterable<Art>, fetch = getSampleDrawing): Promise<ArtBook> {
  const wanted = new Map([...arts].map((art) => [art.key, art]));
  const read = [...wanted.values()].map(async ({ key, name }) => {
    const outlines = await readDrawing(key, fetch);
    const { width, height, shapes } = outlines;
    const drawing = { name, width, height, shapes };
    return [key, { key, drawing, isGround: hasGround(outlines) }] as const;
  });
  return new Map(await Promise.all(read));
}
