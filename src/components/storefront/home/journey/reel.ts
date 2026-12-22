import type { LandingAssetId } from "../data/landing-assets";

/**
 * The journey as a film on the page's own scroll: the places the camera stands at, in order, and the ways between them.
 * Every place owns a stretch of scroll in which the picture stands, and every way a stretch of its own in which the
 * scroll moves the camera, so the film can neither run on without the page nor be left behind by it. What happens on a
 * way is written down in seconds of film (`way`, `beat`); they are shares of its stretch, not time on a clock.
 *
 * Pure figures and rules, so the tests can read them.
 */

export interface Place {
  id: "counter" | "design" | "flat" | "quote" | "signed" | "print" | "warehouse" | "dock" | "shelf";
  /** The stage of the order it belongs to, 1 to 5; 0 is the opening screen. */
  step: 0 | 1 | 2 | 3 | 4 | 5;
  /** Seconds of film the camera is on its way here, and how long what then happens here takes. */
  way: number;
  beat: number;
  /** How much scroll the way here takes, and how much the place is held for, in notches of a wheel. */
  moves: number;
  stands: number;
  /** The picture the camera comes to rest in, when the film draws it; the others are pictures of their own. */
  shot?: LandingAssetId;
}

export const PLACES: readonly Place[] = [
  { id: "counter", step: 0, way: 0, beat: 0, moves: 0, stands: 0.15 },
  { id: "design", step: 1, way: 1.9, beat: 0.4, moves: 4, stands: 1.6 },
  { id: "flat", step: 1, way: 0, beat: 2.1, moves: 3.4, stands: 1.6 },
  { id: "quote", step: 2, way: 1.1, beat: 1.25, moves: 4.2, stands: 1.6 },
  { id: "signed", step: 2, way: 0, beat: 1.5, moves: 3.2, stands: 1.6 },
  { id: "print", step: 3, way: 1.95, beat: 0.3, moves: 4, stands: 1.7, shot: "S3" },
  { id: "warehouse", step: 4, way: 2, beat: 0.3, moves: 4, stands: 1.7, shot: "S6" },
  { id: "dock", step: 5, way: 2, beat: 0.35, moves: 4.6, stands: 1.7, shot: "P5" },
  // The products: the truck has gone, the camera goes down to the ground it stood on.
  { id: "shelf", step: 5, way: 2, beat: 0.3, moves: 4.2, stands: 0.3 },
];

/**
 * What of a way, in film, the words of the place it leaves are gone in, and those of the place it leads to are there in:
 * the old ones are away before the new ones show, and only for a moment there are none.
 */
export function wordsOf(id: Place["id"]): {
  go: readonly [number, number];
  come: readonly [number, number];
} {
  // The dock's stand in the sky: there once the truck is far enough not to be behind them, gone before it drives by.
  return {
    go: id === "shelf" ? [0.08, 0.26] : [0.22, 0.4],
    come: id === "dock" ? [0.6, 0.76] : [0.44, 0.6],
  };
}

/** The camera sets off a moment after the words of the place it leaves have begun to go. */
export const SETS_OFF = 0.12;

/** The second at which each place is reached and everything on it stands. */
export const ARRIVES: readonly number[] = PLACES.reduce<number[]>(
  (times, place, index) => [
    ...times,
    index === 0 ? 0 : times[index - 1]! + (place.way ? SETS_OFF + place.way : 0) + place.beat,
  ],
  [],
);
export const FILM_LENGTH = ARRIVES.at(-1)!;

export const placeAt = (id: Place["id"]) => {
  const index = PLACES.findIndex((place) => place.id === id);
  const place = PLACES[index]!;
  const arrives = ARRIVES[index]!;
  const leaves = index === 0 ? 0 : ARRIVES[index - 1]!;
  return {
    index,
    way: place.way,
    /** When the place before it is left, when the camera is there, and when all of it stands. */
    leaves,
    from: leaves + SETS_OFF,
    there: place.way ? leaves + SETS_OFF + place.way : leaves,
    arrives,
  };
};

/** One notch of a wheel, in pixels: the scroll is counted in them, so a hand does the same work in every window. */
export const NOTCH = 100;

/** Where along the scroll each place begins to stand, and where it is left. */
export const STARTS: readonly number[] = PLACES.reduce<number[]>(
  (starts, place, index) => [
    ...starts,
    index === 0 ? 0 : starts[index - 1]! + PLACES[index - 1]!.stands + place.moves,
  ],
  [],
);
export const ENDS: readonly number[] = PLACES.map((place, index) => STARTS[index]! + place.stands);
export const JOURNEY_SPAN = ENDS.at(-1)!;

/** The place that stands at a point of the scroll, or that the way there leads to. */
export function placeFor(scrolled: number): number {
  let index = 0;
  while (index < PLACES.length - 1 && scrolled > ENDS[index]!) index += 1;
  return index;
}

/**
 * Of a way, how much is gone in film at a share of its scroll: the film slows down towards the picture it comes to and
 * gathers speed again as it leaves it, and never stops dead. The opening screen is left at once.
 */
const wayOf = (p: number, index: number) =>
  index === 1 ? p + p * (1 - p) * 0.6 : p + (p * p * (3 - 2 * p) - p) * 0.7;

/** The moment of the film that belongs to a point of the scroll. */
export function filmAt(scrolled: number): number {
  const index = placeFor(scrolled);
  if (index === 0 || scrolled >= STARTS[index]!) return ARRIVES[index]!;
  const [from, to] = [ENDS[index - 1]!, STARTS[index]!];
  const [before, after] = [ARRIVES[index - 1]!, ARRIVES[index]!];
  return before + (after - before) * wayOf((scrolled - from) / (to - from), index);
}

/** Where on the scroll a name on the rail or a key leads to: the middle of a place's room. */
export const STOPS: readonly number[] = PLACES.map((place, index) =>
  index === 0 ? 0 : STARTS[index]! + place.stands / 2,
);

/** Notches a place's room is reached before it and left after it by the camera's leaning in. */
const BEYOND = 0.6;
/** How far the camera has leant in on what stands at a place, 0 to 1: nothing is ever quite still while the page moves. */
export const leanAt = (scrolled: number, index: number) => {
  const [from, to] = [STARTS[index]! - BEYOND, ENDS[index]! + BEYOND];
  const p = Math.min(1, Math.max(0, (scrolled - from) / (to - from)));
  return p * p * (3 - 2 * p);
};

/** Notches from a place's room within which a page left to itself is brought to it: before it, and past it. */
const NEAR = { before: 1.5, past: 1 };
/**
 * What of a way is nothing to look at when it stands: one picture half through another, the print half behind its cup,
 * the bare white of a page, words not all there yet. In shares of the way's scroll.
 */
const BETWEEN: Partial<Record<Place["id"], readonly [number, number]>> = {
  design: [0.17, 0.4],
  flat: [0.12, 0.5],
  quote: [0.3, 0.52],
  print: [0.3, 0.63],
  warehouse: [0.33, 0.52],
  dock: [0.33, 0.62],
  shelf: [0.18, 0.55],
};

/**
 * Where a page that would come to rest at `to` had better do so: where a picture stands, when one is near enough and
 * not behind `from` already, else where it is.
 */
export function restAt(to: number, from: number, way: number): number {
  for (let index = 1; index < PLACES.length; index += 1) {
    const [low, high] = [STARTS[index]!, ENDS[index]!];
    if (to >= low && to <= high) return to;
    // The nearer end of the room, as the hand comes, and the farther one.
    const [near, far] = way > 0 ? [low, high] : [high, low];
    const inside = 0.1 * way;
    if ((near - to) * way > 0 && (near - to) * way < NEAR.before) return near + inside;
    if ((to - far) * way > 0 && (to - far) * way < NEAR.past && (far - inside - from) * way > 0)
      return far - inside;
    const between = BETWEEN[PLACES[index]!.id];
    if (!between) continue;
    const [first, last] = between.map((share) => ENDS[index - 1]! + PLACES[index]!.moves * share);
    if (to <= first! || to >= last!) continue;
    const [before, after] = way > 0 ? [first!, last!] : [last!, first!];
    const back = (before - from) * way > 0 && Math.abs(to - before) < Math.abs(after - to);
    return back ? before : restAt(after, from, way);
  }
  return to;
}

/** The place told at a moment of the film: it changes as its words come. */
export function stepAt(now: number): number {
  let index = 0;
  while (index < PLACES.length - 1) {
    const { from, arrives, way } = placeAt(PLACES[index + 1]!.id);
    if (now < (way ? from + way * wordsOf(PLACES[index + 1]!.id).come[0] : arrives)) break;
    index += 1;
  }
  return PLACES[index]!.step;
}

/** Eased, but not all: the film itself slows down towards every place (`wayOf`). */
export const eased = (p: number) => p + (p * p * (3 - 2 * p) - p) * 0.5;

/** How fast that goes at `p`, for what the shutter takes in. */
export const speedAt = (p: number) =>
  Math.max(0, (eased(Math.min(1, p + 0.004)) - eased(Math.max(0, p - 0.004))) / 0.008);

/** A move's own share of a longer one: 0 before `from`, 1 after `to`, eased between. */
export const during = (p: number, from: number, to: number) =>
  eased(Math.min(1, Math.max(0, (p - from) / (to - from))));
