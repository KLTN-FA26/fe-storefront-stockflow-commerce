import type { Body } from "../shelf-layout";

/**
 * The way out of the products: the camera goes on into the ink of the one in front until there is nothing else, and
 * the next section stands on that same ink. Everything here follows the scroll, forwards as backwards, and says for a
 * share of the way (0 to 1) what is seen. Pure figures, so the tests can read them.
 *
 * It goes `deep` into the ink where the pictures for that are made. Whoever scrolls on before they are gets a `step`
 * nearer, no further than the picture there is stays sharp, while the ink comes over it.
 */
export type Way = "deep" | "step";

const clamp = (value: number) => Math.min(1, Math.max(0, value));
/** Level at both ends. */
const smooth = (p: number) => p * p * (3 - 2 * p);

/** The words and the products behind are gone before the camera sets off for good. */
const LEAVES = 0.24;
/** The camera's own way, and where the even ink comes over the picture of it. */
const CLOSES = [0.1, 0.9] as const;
const EVENS = { deep: [0.7, 0.94], step: [0.16, 0.6] } as const;

export const seen = (p: number) => 1 - smooth(clamp(p / LEAVES));
export function evened(p: number, way: Way): number {
  const [from, to] = EVENS[way];
  return smooth(clamp((p - from) / (to - from)));
}

/** How far the camera has gone in, as its share of all the nearer it gets: it sets off gently and then goes evenly. */
export function closed(p: number): number {
  const way = clamp((p - CLOSES[0]) / (CLOSES[1] - CLOSES[0]));
  return way * way * (1.6 - 0.6 * way);
}

interface Point {
  x: number;
  y: number;
}
interface Size {
  width: number;
  height: number;
}
/** A place on the stage, in pixels, and how many times as large what is there has become. */
export interface Lens extends Point {
  scale: number;
}

/** The furthest it goes in: past this a small place of ink is as good as the window full of it. */
const MOST = 16;
const STEP = 1.6;

/** How many times nearer it comes, until a place of flat ink `wide` pixels across fills the window. */
export const nearestOf = (way: Way, wide: number, { width }: Size) =>
  way === "step" ? STEP : Math.max(STEP, Math.min(MOST, (1.06 * width) / wide));

/** Where the place it goes to stands, from where it is at first to the window's middle. */
const alongAt = (way: number, from: Point, nearest: number, { width, height }: Size): Lens => {
  const pan = smooth(way);
  return {
    x: from.x + (width / 2 - from.x) * pan,
    y: from.y + (height / 2 - from.y) * pan,
    scale: nearest ** way,
  };
};

export const lensAt = (p: number, from: Point, nearest: number, view: Size): Lens =>
  alongAt(closed(p), from, nearest, view);

/** All the window shows from the moment the lens is `scale` in: in pixels of the stage as it was before. */
export function seenFrom(scale: number, from: Point, nearest: number, view: Size): Body {
  const first = Math.min(1, Math.log(scale) / Math.log(nearest));
  const steps = Array.from({ length: 13 }, (_, step) =>
    alongAt(first + ((1 - first) * step) / 12, from, nearest, view),
  );
  const left = Math.max(...steps.map((lens) => lens.x / lens.scale));
  const top = Math.max(...steps.map((lens) => lens.y / lens.scale));
  const right = Math.max(...steps.map((lens) => (view.width - lens.x) / lens.scale));
  const foot = Math.max(...steps.map((lens) => (view.height - lens.y) / lens.scale));
  return { left: from.x - left, top: from.y - top, width: left + right, height: top + foot };
}
