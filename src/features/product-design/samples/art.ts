import { z } from "zod";

import { libraryDrawingSchema, slotCount, type LibraryDrawing } from "../engine/document/schema";

// The drawings the studio's samples are made of. They come with the studio, not from the design library: a sample is a
// composition that knows its drawing (where the middle of a wreath is open, what stands on a foot), and must not break
// when somebody hides or replaces a library entry. A design keeps its own copy of the outlines either way.

/** As the library keeps a drawing: the outlines, and their SHA-256, the key a document names them by. */
const artSchema = libraryDrawingSchema.extend({ key: z.string().regex(/^[0-9a-f]{64}$/) });

export type SampleArt = { key: string; drawing: LibraryDrawing; slots: number };

/** Each in a file of its own, fetched when a sample that uses it is shown: together they are about a megabyte. */
const FILES = {
  "cut-paper": () => import("./art/cut-paper.json"),
  wildflowers: () => import("./art/wildflowers.json"),
  dishes: () => import("./art/dishes.json"),
  coffee: () => import("./art/coffee.json"),
  "new-year": () => import("./art/new-year.json"),
  "new-year-red": () => import("./art/new-year-red.json"),
  blocks: () => import("./art/blocks.json"),
  contours: () => import("./art/contours.json"),
  waves: () => import("./art/waves.json"),
  "word-wall": () => import("./art/word-wall.json"),
  "wreath-flowers": () => import("./art/wreath-flowers.json"),
  "wreath-leaves": () => import("./art/wreath-leaves.json"),
  "wreath-coffee": () => import("./art/wreath-coffee.json"),
  "wreath-dishes": () => import("./art/wreath-dishes.json"),
  "wreath-new-year": () => import("./art/wreath-new-year.json"),
  meadow: () => import("./art/meadow.json"),
  "meadow-narrow": () => import("./art/meadow-narrow.json"),
  "meadow-wide": () => import("./art/meadow-wide.json"),
  "block-band": () => import("./art/block-band.json"),
  "frame-coffee": () => import("./art/frame-coffee.json"),
  "frame-flowers": () => import("./art/frame-flowers.json"),
  "frame-flowers-wide": () => import("./art/frame-flowers-wide.json"),
  "frame-cut-paper": () => import("./art/frame-cut-paper.json"),
  "frame-cut-paper-wide": () => import("./art/frame-cut-paper-wide.json"),
  "frame-dishes-wide": () => import("./art/frame-dishes-wide.json"),
  "frame-flowers-long": () => import("./art/frame-flowers-long.json"),
  "frame-cut-paper-long": () => import("./art/frame-cut-paper-long.json"),
  "frame-dishes-long": () => import("./art/frame-dishes-long.json"),
  "frame-flowers-low": () => import("./art/frame-flowers-low.json"),
  "frame-cut-paper-low": () => import("./art/frame-cut-paper-low.json"),
  "frame-dishes-low": () => import("./art/frame-dishes-low.json"),
  "label-round": () => import("./art/label-round.json"),
  "label-oval": () => import("./art/label-oval.json"),
  "label-long": () => import("./art/label-long.json"),
  plaque: () => import("./art/plaque.json"),
  "plaque-long": () => import("./art/plaque-long.json"),
  "say-drink-cool": () => import("./art/say-drink-cool.json"),
  "say-so-tasty": () => import("./art/say-so-tasty.json"),
  "say-saigon-coffee": () => import("./art/say-saigon-coffee.json"),
  "say-open-to-joy": () => import("./art/say-open-to-joy.json"),
  "say-thank-you": () => import("./art/say-thank-you.json"),
  "say-slow-down": () => import("./art/say-slow-down.json"),
  "say-steaming": () => import("./art/say-steaming.json"),
  "say-handmade": () => import("./art/say-handmade.json"),
  "say-new-year": () => import("./art/say-new-year.json"),
  "say-cake-joy": () => import("./art/say-cake-joy.json"),
  "say-every-morning": () => import("./art/say-every-morning.json"),
  "say-see-you": () => import("./art/say-see-you.json"),
} satisfies Record<string, () => Promise<{ default: unknown }>>;

export type ArtId = keyof typeof FILES;

export const ART_IDS = Object.keys(FILES) as ArtId[];

/** How high each is to its width, known before its file is fetched: which samples a product can have hangs on it. */
export const ART_RATIO: Readonly<Record<ArtId, number>> = {
  "cut-paper": 1,
  wildflowers: 1,
  dishes: 1,
  coffee: 1,
  "new-year": 1,
  "new-year-red": 1,
  blocks: 1,
  contours: 1,
  waves: 1,
  "word-wall": 1,
  "wreath-flowers": 1,
  "wreath-leaves": 1,
  "wreath-coffee": 1,
  "wreath-dishes": 1,
  "wreath-new-year": 1,
  meadow: 0.5085,
  "meadow-narrow": 0.8914,
  "meadow-wide": 0.3207,
  "block-band": 0.5,
  "frame-coffee": 1.3,
  "frame-flowers": 1.3,
  "frame-flowers-wide": 0.64,
  "frame-cut-paper": 1.3,
  "frame-cut-paper-wide": 0.64,
  "frame-dishes-wide": 0.64,
  "frame-flowers-long": 0.415,
  "frame-cut-paper-long": 0.415,
  "frame-dishes-long": 0.415,
  "frame-flowers-low": 0.27,
  "frame-cut-paper-low": 0.27,
  "frame-dishes-low": 0.27,
  "label-round": 1,
  "label-oval": 0.712,
  "label-long": 0.42,
  plaque: 0.69,
  "plaque-long": 0.42,
  "say-drink-cool": 0.8245,
  "say-so-tasty": 0.6928,
  "say-saigon-coffee": 0.6689,
  "say-open-to-joy": 0.977,
  "say-thank-you": 0.5873,
  "say-slow-down": 0.8222,
  "say-steaming": 0.7369,
  "say-handmade": 1.0048,
  "say-new-year": 0.6645,
  "say-cake-joy": 0.7799,
  "say-every-morning": 0.7947,
  "say-see-you": 0.8547,
};

export type ArtBook = ReadonlyMap<ArtId, SampleArt>;

const reads = new Map<ArtId, Promise<SampleArt>>();

/** The drawing `id`, fetched once; one that could not be is tried again the next time it is asked for. */
export function readArt(id: ArtId): Promise<SampleArt> {
  const known = reads.get(id);
  if (known) return known;
  const read = FILES[id]().then((file) => {
    const { key, ...drawing } = artSchema.parse(file.default);
    return { key, drawing, slots: slotCount(drawing) };
  });
  reads.set(id, read);
  read.catch(() => reads.delete(id));
  return read;
}

export const readArts = async (ids: Iterable<ArtId>): Promise<ArtBook> =>
  new Map(await Promise.all([...new Set(ids)].map(async (id) => [id, await readArt(id)] as const)));
