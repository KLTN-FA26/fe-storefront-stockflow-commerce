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
  /** Seconds a gesture's travel here takes, by the clock. */
  takes?: number;
  /** The picture the camera comes to rest in, when the film draws it; the others are pictures of their own. */
  shot?: LandingAssetId;
}

export const PLACES: readonly Place[] = [
  { id: "counter", step: 0, way: 0, beat: 0, moves: 0, stands: 0.3 },
  { id: "design", step: 1, way: 1.9, beat: 0.4, moves: 3.2, stands: 0.6, takes: 2 },
  { id: "flat", step: 1, way: 0, beat: 2.1, moves: 3, stands: 0.6, takes: 1.6 },
  { id: "quote", step: 2, way: 1.1, beat: 1.25, moves: 3.6, stands: 0.6, takes: 2 },
  { id: "signed", step: 2, way: 0, beat: 1.5, moves: 2.4, stands: 0.6, takes: 1.4 },
  { id: "print", step: 3, way: 1.95, beat: 0.3, moves: 3.4, stands: 0.6, takes: 2.1, shot: "S3" },
  { id: "warehouse", step: 4, way: 2, beat: 0.3, moves: 3.4, stands: 0.6, takes: 2.1, shot: "S6" },
  { id: "dock", step: 5, way: 2, beat: 0.35, moves: 4.2, stands: 0.6, takes: 2.3, shot: "P5" },
  // The products: the truck has gone, the camera goes down to the ground it stood on. It is held until what follows the
  // hand a little late has caught up; only then does the page move on.
  { id: "shelf", step: 5, way: 2, beat: 0.3, moves: 3.6, stands: 0.6, takes: 2.1 },
];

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

/** Notches a place stands for on the near side of its stop. */
const BESIDE = 0.3;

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

/** The moment of the film that belongs to a point of the scroll. */
export function filmAt(scrolled: number): number {
  const index = placeFor(scrolled);
  if (index === 0 || scrolled >= STARTS[index]!) return ARRIVES[index]!;
  const [from, to] = [ENDS[index - 1]!, STARTS[index]!];
  const [before, after] = [ARRIVES[index - 1]!, ARRIVES[index]!];
  return before + (after - before) * ((scrolled - from) / (to - from));
}

/** Where on the scroll the page rests at each place: with room either way before the camera moves. */
export const STOPS: readonly number[] = PLACES.map((_, index) =>
  index === 0 ? 0 : STARTS[index]! + BESIDE,
);

/** How far the scroll is through a place's own room, 0 to 1: the camera leans in by it while it stands there. */
export const leanAt = (scrolled: number, index: number) =>
  Math.min(1, Math.max(0, (scrolled - STARTS[index]!) / PLACES[index]!.stands));

/** The place told at a moment of the film: it changes while the camera is fastest and the old picture leaves. */
export function stepAt(now: number): number {
  let index = 0;
  while (index < PLACES.length - 1) {
    const { from, arrives, way } = placeAt(PLACES[index + 1]!.id);
    if (now < (way ? from + way * 0.56 : arrives)) break;
    index += 1;
  }
  return PLACES[index]!.step;
}

/** Hardly eased: the page itself sets off and comes to rest like a camera on a dolly (scroll-stops.ts). */
export const eased = (p: number) => p + (p * p * (3 - 2 * p) - p) * 0.25;

/** How fast that goes at `p`, for what the shutter takes in. */
export const speedAt = (p: number) =>
  Math.max(0, (eased(Math.min(1, p + 0.004)) - eased(Math.max(0, p - 0.004))) / 0.008);

/** A move's own share of a longer one: 0 before `from`, 1 after `to`, eased between. */
export const during = (p: number, from: number, to: number) =>
  eased(Math.min(1, Math.max(0, (p - from) / (to - from))));

/** The way from the papers to the printed blanks, in windows, with a wall's end between them. */
export const PRINT_GAP = 0.12;
export const PRINT_STRIP = 1 + PRINT_GAP;
/** How far along that strip the lens is; one move, so the page's own swing and the film read the same figure. */
export const alongPrint = (now: number) => {
  const { from, way } = placeAt("print");
  return PRINT_STRIP * eased(Math.min(1, Math.max(0, (now - from) / way)));
};
