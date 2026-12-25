import { dabOf, middleOf, outlineOf, type Press, stretchOf } from "./stroke";

/**
 * The one line of the page. In the opening it runs high while the order waits for the customer and low while the company
 * works on it; in the windows after it, left and right. It leaves each window where it comes into the next.
 */

/** The opening's stage, in its own unit (process.module.css). */
export const STAGE = { wide: 85, high: 39.3 } as const;
/** The upper and the lower height of the line: where the things stand. */
export const SHELF = { yours: 18.9, ours: 34.4 } as const;

/** On past both sides of the stage, for windows that are wider than it. */
const PAST = 70;

const across = (from: number, to: number): Press[] => [
  [-PAST, from, 0.95],
  [14, from, 0.95],
  [29.4, from, 0.95],
  [33.3, from + 0.4, 1.08],
  [35.6, from + 4, 1.65],
  [36.8, (from + to) / 2 + 0.2, 1.95],
  [38.1, to - 4, 1.65],
  [40.6, to - 0.4, 1.08],
  [44.4, to, 0.95],
  [66, to, 0.95],
  [STAGE.wide + PAST, to, 0.95],
];
export const ACROSS = outlineOf(middleOf(across(SHELF.yours, SHELF.ours)));

/** A window after the opening: 80 units of the page's column wide, and as high as it is at 16 by 9. */
export const WINDOW = { wide: 80, high: 44 } as const;

const inWindow = (index: number, points: readonly Press[]): Press[] =>
  points.map(([x, y, wide]) => [x, y + index * WINDOW.high, wide]);

/** Through the four phases. It comes back in where the truck of the opening left with it: on the right. */
const DOWN: readonly Press[] = [
  ...inWindow(0, [
    [WINDOW.wide + PAST, 5.2, 0.95],
    [84, 5.2, 0.95],
    [62, 5.3, 0.97],
    [48, 6.1, 1.15],
    [39.5, 10, 1.5],
    [35.6, 17, 1.6],
    [34.9, 25, 1.35],
    [36.4, 33, 1.4],
    [38.8, 40, 1.5],
  ]),
  ...inWindow(1, [
    [39.4, 3, 1.5],
    [36.8, 10, 1.5],
    [34.8, 17, 1.35],
    [36, 25, 1.35],
    [39.6, 33, 1.5],
    [41, 40, 1.5],
  ]),
  ...inWindow(2, [
    [39.4, 2.6, 1.5],
    [35.7, 7.4, 1.35],
    [36.3, 11.4, 1.35],
    [41.6, 14.8, 1.7],
    [46, 18.6, 1.4],
    [47.1, 25, 1.3],
    [46.8, 33, 1.4],
    [45.5, 40.6, 1.5],
  ]),
  ...inWindow(3, [
    [43.4, 3.4, 1.55],
    [37, 8.6, 1.45],
    [35.4, 13, 1.25],
    [39.6, 17, 1.6],
    [45.2, 20.6, 1.35],
    [45, 25, 1.4],
    [39.4, 28.4, 1.7],
    [35.2, 32.6, 1.35],
    [37.4, 38.6, 1.45],
    [45, 41.6, 1.05],
    [56, 41.8, 0.95],
    [80, 41.8, 0.95],
    [WINDOW.wide + PAST, 41.8, 0.95],
  ]),
];
const down = middleOf(DOWN);
/** Its piece in each of the four phases. */
export const PIECES = [0, 1, 2, 3].map((index) =>
  stretchOf(down, index * WINDOW.high, (index + 1) * WINDOW.high),
);

/** Past what holds an order up, and out of the last window. It has turned down before it is over the title. */
const held = middleOf([
  [WINDOW.wide + PAST, 1.9, 0.95],
  [84, 1.9, 0.95],
  [50, 1.95, 0.97],
  [26, 2.1, 1.05],
  [13.5, 2.45, 1.2],
  [8, 4.4, 1.55],
  [5.4, 8.2, 1.6],
  [4.6, 13, 1.5],
  [4.6, 17, 1.5],
  [4.6, 24, 1.5],
  [4.6, 34, 1.5],
  [4.8, 46, 1.5],
  [4.8, 52, 1.5],
]);
/** Where the causes stand beside it, as shares of the window's height, and how far the line stops at each. */
export const HOLDS = { at: [0.35, 0.513, 0.676, 0.839], gap: 0.052 } as const;

const stops = HOLDS.at.map((at) => (at - HOLDS.gap / 2) * WINDOW.high);
const starts = HOLDS.at.map((at) => (at + HOLDS.gap / 2) * WINDOW.high);
/** How far a bridge reaches under the round ends on either side of it. */
const UNDER = 1.4;

export const HELD = {
  /** While all four are open: down to the first cause, from each to the next, and on out of the window. */
  parts: [undefined, ...starts].map((from, i) => dabOf(held, from, stops[i])),
  /** What closes each gap. */
  bridges: stops.map((stop, i) => dabOf(held, stop - UNDER, starts[i]! + UNDER)),
} as const;
