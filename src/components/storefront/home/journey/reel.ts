import type { LandingAssetId } from "../data/landing-assets";

/**
 * The journey as a film: the places the camera stands at, in order, how long it takes from each to the next, and what
 * then happens there. The scroll does not drag the film along; it only says at which place the camera should be. The
 * way there is then played at its own pace (player.ts), so whatever a wheel or a hand does, the film only ever stops
 * at a composed place, and what belongs to one place has left before the next one is named.
 *
 * After the contract there are three places and three moves, no more: along to the printed blanks, past the
 * wall into the warehouse's aisle, up through its roof and down to the dock (projection.ts).
 *
 * Pure figures and rules, so the tests can read them.
 */

export interface Place {
  id: "counter" | "design" | "flat" | "quote" | "signed" | "print" | "warehouse" | "dock" | "shelf";
  /** The stage of the order it belongs to, 1 to 5; 0 is the opening screen. */
  step: 0 | 1 | 2 | 3 | 4 | 5;
  /** Seconds the camera is on its way here, and how long what then happens here takes. */
  way: number;
  beat: number;
  /** The picture the camera comes to rest in, when the film draws it; the others are pictures of their own. */
  shot?: LandingAssetId;
}

export const PLACES: readonly Place[] = [
  { id: "counter", step: 0, way: 0, beat: 0 },
  { id: "design", step: 1, way: 1.9, beat: 0.4 },
  { id: "flat", step: 1, way: 0, beat: 2.1 },
  { id: "quote", step: 2, way: 1.5, beat: 1.25 },
  { id: "signed", step: 2, way: 0, beat: 1.5 },
  { id: "print", step: 3, way: 2.4, beat: 0.3, shot: "S3" },
  { id: "warehouse", step: 4, way: 3.1, beat: 0.3, shot: "S6" },
  { id: "dock", step: 5, way: 5.6, beat: 0.9, shot: "P5" },
  // The products: the truck has gone, the camera goes down to the ground it stood on.
  { id: "shelf", step: 5, way: 3.4, beat: 0.35 },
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

/** How much scrolling, in screens, belongs to a place: about three notches of a wheel; the opening gives way sooner. */
const ROOM = PLACES.map((place) => (place.id === "counter" ? 0.2 : 0.4));
/** Where along the scroll each place begins, and where the last one ends. */
export const ZONES: readonly number[] = ROOM.reduce<number[]>(
  (starts, room) => [...starts, starts.at(-1)! + room],
  [0],
);
/** The last place is held a moment longer before the page moves on. */
export const JOURNEY_EXIT = 0.12;
export const JOURNEY_SPAN = ZONES.at(-1)! + JOURNEY_EXIT;

/** A little way back over a place's beginning before the camera turns round, so a trembling hand moves nothing. */
const GIVE = 0.08;

/** The place the scroll asks for, given the one it asked for last. */
export function placeFor(scrolled: number, last: number): number {
  let index = 0;
  while (index < PLACES.length - 1 && scrolled >= ZONES[index + 1]!) index += 1;
  return index === last - 1 && scrolled > ZONES[last]! - GIVE ? last : index;
}

/** How far the scroll is through a place's own room, 0 to 1: the camera leans in by it while it stands there. */
export const leanAt = (scrolled: number, index: number) =>
  Math.min(1, Math.max(0, (scrolled - ZONES[index]!) / (ZONES[index + 1]! - ZONES[index]!)));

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

/** Sets off like a camera on a head, comes to rest a good deal softer; both ends stand still. */
export const eased = (p: number) => {
  const soft = p * p * (3 - 2 * p);
  const softer = p * p * p * (p * (p * 6 - 15) + 10);
  return soft + (softer - soft) * p;
};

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
