import { HILLS, MASTER_EDGES } from "../../cup-print/artwork";
import { ARTWORK_ASPECT } from "../cup-demo-artwork";
import { type Edge, fieldBetween, polygon } from "./curves";

/**
 * "Dòng chảy" as lines instead of pixels, to be drawn as wide as the window: the very edges and shares the cup's print
 * is made of (cup-print/artwork.ts). One front of the cup is 100 wide, so nothing is stretched: whatever width it is
 * given, it is the print one has just seen, only nearer.
 */
const WIDE = 100;
const HIGH = (2 * WIDE) / ARTWORK_ASPECT;

/** On at either side of the front, as the print goes round the cup: a low, wide window shows more than one. */
const FROM = -70;
const TO = 170;

const turnAt = (x: number) => (x / WIDE - 0.5) * 2 * Math.PI;

/** The line that share of the way from the crest line to the foot line. */
const lineAt =
  (share: number): Edge =>
  (x) => {
    const [crest, foot] = [MASTER_EDGES.crest(turnAt(x)), MASTER_EDGES.foot(turnAt(x))];
    return HIGH * (crest + (foot - crest) * share);
  };

const bandOf = ([from, to]: readonly [number, number]) =>
  fieldBetween(lineAt(from), lineAt(to), FROM, TO);

/** Millimetres on the cup, whose front is 117.81 of them, in the unit used here. */
const mm = (value: number) => (value / 117.81) * WIDE;

/** Left of the front's middle, over the valley: a star at Christmas, a low sun on every other day. */
const LAMP_X = WIDE / 2 - mm(14);
const RAYS = [1, 0.4, 0.74, 0.4, 1.55, 0.4, 0.74, 0.4];

function star(size: number, x: number, y: number): string {
  const tip = (turn: number, long: number) =>
    [x + size * long * Math.sin(turn), y - size * long * Math.cos(turn)] as const;
  return polygon(
    RAYS.flatMap((long, index) => [
      tip((index * Math.PI) / 4, long),
      tip(((index + 0.5) * Math.PI) / 4, 0.135),
    ]),
  );
}

/** From the sky over the star down to where the lowest ink ends; under it is bare paper. */
const TOP = 4;
const FOOT = HIGH * 0.8165;

export const PRINT = {
  /** Width and height in fronts, for the element it is drawn in. */
  size: { wide: (TO - FROM) / WIDE, high: (FOOT - TOP) / WIDE },
  viewBox: [FROM, TOP, TO - FROM, FOOT - TOP]
    .map((value) => Math.round(value * 100) / 100)
    .join(" "),
  /** Painted in this order, on a ground of the first ink; every field a path of its own (curves.ts). */
  paper: [bandOf(HILLS.light), fieldBetween(lineAt(0), () => FOOT + 1, FROM, TO)],
  second: HILLS.second.map(bandOf),
  ink: HILLS.ground.map(bandOf),
  star: star(mm(12), LAMP_X, HIGH * 0.225),
  sun: { cx: LAMP_X, cy: HIGH * 0.27, r: mm(9.5) },
} as const;
