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
  id:
    | "counter"
    | "design"
    | "flat"
    | "quote"
    | "signed"
    | "print"
    | "warehouse"
    | "dock"
    | "shelf"
    | "price"
    | "ink";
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

/*
 * Even under the hand: a rest is half a notch, so every notch of the wheel moves the picture, and the ways are as long as
 * their film asks for, so no notch moves it much more than another (stage-logic.test.ts turns the wheel through all of it).
 */
export const PLACES: readonly Place[] = [
  { id: "counter", step: 0, way: 0, beat: 0, moves: 0, stands: 0.15 },
  { id: "design", step: 1, way: 1.9, beat: 0.3, moves: 4.2, stands: 0.5 },
  { id: "flat", step: 1, way: 0, beat: 2.1, moves: 4.5, stands: 0.5 },
  { id: "quote", step: 2, way: 1.3, beat: 0.9, moves: 4.8, stands: 0.5 },
  { id: "signed", step: 2, way: 0, beat: 1.8, moves: 4.3, stands: 0.5 },
  { id: "print", step: 3, way: 2.2, beat: 0.2, moves: 5.4, stands: 0.5, shot: "S3" },
  { id: "warehouse", step: 4, way: 2.2, beat: 0, moves: 5, stands: 0.5, shot: "S6" },
  { id: "dock", step: 5, way: 2.3, beat: 0, moves: 5.4, stands: 0.5, shot: "P5" },
  // The products: the truck has gone, the camera goes down to the ground it stood on.
  { id: "shelf", step: 5, way: 2.3, beat: 0, moves: 5.2, stands: 0.5 },
  // What the one in front costs: the products stay as they stand, only the words beside them change.
  { id: "price", step: 5, way: 0, beat: 0.6, moves: 1.3, stands: 0.5 },
  // Into the front one, until its ink is all there is: the ground the rest of the page begins on (shelf.ts).
  { id: "ink", step: 5, way: 2, beat: 0, moves: 4.5, stands: 0.2 },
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
  // Those of the press come when the table has gone out from under them, which is as the camera comes to rest. The
  // hall's are lettered on its end wall: they are gone before the camera, going on, has taken them up to the header.
  // Those beside the contract are gone before its paper, growing, has reached them.
  const come = { dock: [0.8, 0.92], print: [0.98, 1.09], warehouse: [0.54, 0.66] } as const;
  const go = {
    print: [-0.05, 0.1],
    shelf: [0.08, 0.2],
    ink: [0, 0.3],
    dock: [-0.05, 0.08],
  } as const;
  return {
    go: id in go ? go[id as keyof typeof go] : [0.16, 0.28],
    come: id in come ? come[id as keyof typeof come] : [0.46, 0.58],
  };
}

/** The same where the camera stays and only what it sees changes: in seconds from there. */
export const TOLD = {
  flat: { go: [0, 0.3] },
  signed: { go: [0, 0.3], come: [0.55, 0.9] },
  price: { go: [0, 0.22], come: [0.28, 0.55] },
} as const;

/** When the signed paper gives way to the paper of the stack, in shares of the way there: both fill the window. */
export const WHITE = { from: 0.4, to: 0.52, leaves: 0.45 } as const;

/**
 * When the hall's light goes and the yard's comes, in shares of the way there. The one is nearly gone before the other
 * is much: two bright pictures, one through the other, are neither.
 */
export const YARD = { from: 0.37, dark: 0.49, comes: 0.43, to: 0.55 } as const;

/** The camera sets off a moment after the words of the place it leaves have begun to go. */
const SETS_OFF = 0.12;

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
const SLOWS = 0.32;
const wayOf = (p: number, index: number) =>
  index === 1 ? p + p * (1 - p) * 0.3 : p + (p * p * (3 - 2 * p) - p) * SLOWS;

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

/** The share of the way into the front product from which its ink is all there is. */
const FILLED = 0.97;
/** How much scroll is left of the film from there, in notches: what stands over it takes the ink's colour. */
export const INK_FULL = PLACES.at(-1)!.stands + PLACES.at(-1)!.moves * (1 - FILLED);

/** Notches a place's room is reached before it and left after it by the camera's leaning in. */
const BEYOND = 0.6;
/** How far the camera has leant in on what stands at a place, 0 to 1: nothing is ever quite still while the page moves. */
export const leanAt = (scrolled: number, index: number) => {
  const [from, to] = [STARTS[index]! - BEYOND, ENDS[index]! + BEYOND];
  const p = Math.min(1, Math.max(0, (scrolled - from) / (to - from)));
  return p * p * (3 - 2 * p);
};

/**
 * Notches from a place's room within which a page left to itself is brought to it: before it, and past it. Little enough
 * that a notch is never answered by half of one or by two.
 */
const NEAR = { before: 0.55, past: 0.45 };
/** How far inside a room such a page is brought. */
const INSIDE = 0.1;
/** What of a way, in film, is one picture half through another or the bare white of a page. */
const CROSSES: Partial<Record<Place["id"], readonly [number, number]>> = {
  quote: [0.4, 0.6],
  print: [0.34, WHITE.to],
  warehouse: [0.38, 0.54],
  dock: [YARD.from, YARD.to],
};

/** Where on the scroll a moment of the film is. */
function scrollAt(now: number): number {
  let [low, high] = [0, JOURNEY_SPAN];
  for (let step = 0; step < 30; step += 1) {
    const middle = (low + high) / 2;
    if (filmAt(middle) < now) low = middle;
    else high = middle;
  }
  return high;
}

/**
 * Where the picture is nothing to look at when it stands: there, and while words come or go. Each is a notch at most, or
 * hardly more, in the order of the scroll. The way into the last place is the products' own (shelf.ts).
 */
const HALVES: readonly (readonly [number, number])[] = PLACES.slice(1, -1)
  .flatMap(({ id, way }) => {
    const { from, leaves } = placeAt(id);
    const { go, come } = wordsOf(id);
    // Before the products nothing else moves: between the words that go and those that come there is nothing to read.
    const price = [TOLD.price.go[0], TOLD.price.come[1]] as const;
    const told =
      id === "price" ? [price] : id === "flat" || id === "signed" ? Object.values(TOLD[id]) : null;
    const cross = CROSSES[id];
    return told
      ? told.map((part) => part.map((seconds) => leaves + seconds))
      : [go, ...(cross ? [cross] : []), come].map((part) =>
          part.map((share) => Math.max(leaves, from + way * share)),
        );
  })
  .map(([from, to]) => [scrollAt(from! + 1e-4), scrollAt(to!)] as const)
  .sort(([one], [other]) => one - other);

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
    const inside = INSIDE * way;
    if ((near - to) * way > 0 && (near - to) * way < NEAR.before) return near + inside;
    if ((to - far) * way > 0 && (to - far) * way < NEAR.past && (far - inside - from) * way > 0)
      return far - inside;
  }
  for (const [low, high] of HALVES) {
    if (to <= low || to >= high) continue;
    const [before, after] = way > 0 ? [low, high] : [high, low];
    const back = (before - from) * way > 0 && Math.abs(to - before) < Math.abs(after - to);
    // From either end a room may be near enough.
    return restAt(back ? before : after, from, way);
  }
  return to;
}

/** The place told at a moment of the film: it changes as its words come, or as its picture does where they come late. */
export function stepAt(now: number): number {
  let index = 0;
  while (index < PLACES.length - 1) {
    const { from, arrives, way } = placeAt(PLACES[index + 1]!.id);
    const told = Math.min(0.5, wordsOf(PLACES[index + 1]!.id).come[0]);
    if (now < (way ? from + way * told : arrives)) break;
    index += 1;
  }
  return PLACES[index]!.step;
}

/** Eased, but not all: the film itself slows down towards every place (`wayOf`). */
export const eased = (p: number) => p + (p * p * (3 - 2 * p) - p) * 0.4;

/** How fast that goes at `p`, for what the shutter takes in. */
export const speedAt = (p: number) =>
  Math.max(0, (eased(Math.min(1, p + 0.004)) - eased(Math.max(0, p - 0.004))) / 0.008);

/** A move's own share of a longer one: 0 before `from`, 1 after `to`, eased between. */
export const during = (p: number, from: number, to: number) =>
  eased(Math.min(1, Math.max(0, (p - from) / (to - from))));
