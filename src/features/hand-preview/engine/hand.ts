import { Vector3 } from "three";

import type { Flow } from "./flow";

/**
 * A hand as this feature sees it. Everything lives in the picture AS SHOWN, which is mirrored: the tracker's points are
 * flipped once, where they come in (`mirrored`), and from there on the mirrored picture is treated as what a camera saw.
 * The product is never flipped, so its lettering reads the right way round in a picture that behaves like a mirror.
 *
 * Space: the camera stands at the origin and looks down −Z, +Y is up, millimetres.
 */

/** The points of a hand, by the tracker's numbering. */
export const JOINTS = 21;
export const WRIST = 0;
export const THUMB = [1, 2, 3, 4] as const;
/** Index, middle, ring and little finger: knuckle, two joints, tip. */
export const FINGERS = [
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
] as const;
/** The same joint of each of the four fingers, from the knuckles to the tips. */
export const ROWS = [0, 1, 2, 3].map((i) => FINGERS.map((finger) => finger[i]!));

/** The camera's lens: the size of its picture and its focal length, in pixels. */
export type Lens = { width: number; height: number; focal: number };

/** What the tracker says of one hand, flipped into the picture as shown. */
export type SeenHand = {
  /** x, y of the points in pixels, y downwards. */
  points: Float32Array;
  /** x, y, z of the points in metres round the hand's middle: x right, y up, z towards the viewer. */
  shape: Float32Array;
  /** The hand as shown is shaped like a right one (a left hand in front of the mirror). */
  right: boolean;
  /** How sure the tracker is, 0 to 1. */
  score: number;
  /** How its skin went since the picture before, in pixels of the picture as shown (see flow.ts). */
  flow?: Flow | undefined;
};

/** The horizontal angle a laptop's or a desk webcam's lens takes in; nothing in the browser tells it. */
const USUAL_VIEW_DEG = 64;

/** The lens of a picture of this size, taking the usual angle across its long side. */
export function usualLens(width: number, height: number): Lens {
  const long = Math.max(width, height);
  return { width, height, focal: long / 2 / Math.tan((USUAL_VIEW_DEG * Math.PI) / 360) };
}

/** Where a point of the camera's space falls in the picture, in pixels. */
export function toPicture(point: Vector3, { width, height, focal }: Lens): [number, number] {
  const depth = -point.z;
  return [width / 2 + (focal * point.x) / depth, height / 2 - (focal * point.y) / depth];
}

/** The point `depth` millimetres in front of the camera that falls on this pixel. */
export function fromPicture(x: number, y: number, depth: number, lens: Lens, into = new Vector3()) {
  return into.set(
    ((x - lens.width / 2) / lens.focal) * depth,
    (-(y - lens.height / 2) / lens.focal) * depth,
    -depth,
  );
}

/** Half the thickness of an adult's hand at each point, for a hand `ADULT_LENGTH` long. */
export const THICKNESS: readonly number[] = [
  21, 17, 13.5, 10.6, 9.2, 12.4, 9.7, 8.4, 7.4, 12.6, 9.9, 8.6, 7.5, 12, 9.3, 8, 7.1, 11, 8.3, 7.2,
  6.4,
];

/** Wrist crease to the tip of the middle finger, millimetres: between the men's and the women's mean. */
export const ADULT_LENGTH = 178;
/** The tracker's last point lies this far before the end of the finger. */
const BEYOND_TIP = 5;

const between = (points: readonly Vector3[], a: number, b: number) =>
  points[a]!.distanceTo(points[b]!);

/** The length of the hand along its middle finger, however the finger is bent. */
export function lengthOf(points: readonly Vector3[]): number {
  return (
    between(points, 0, 9) +
    between(points, 9, 10) +
    between(points, 10, 11) +
    between(points, 11, 12) +
    BEYOND_TIP
  );
}

/** A tapered limb between two points of the hand. */
export type Limb = {
  from: Vector3;
  to: Vector3;
  fromRadius: number;
  toRadius: number;
  /** How many times as far away as they are seen its two ends were put, if they were moved. */
  further?: readonly [number, number];
};

/** The limbs a hand is made of: pairs of points, and by how much each end is thicker than `THICKNESS`. */
const LIMBS: readonly (readonly [number, number, number, number])[] = [
  ...(FINGERS.flatMap(([a, b, c, d]) => [
    [a, b, 1, 1],
    [b, c, 1, 1],
    [c, d, 1, 1],
  ]) as [number, number, number, number][]),
  // thumb and its ball
  [3, 4, 1, 1],
  [2, 3, 1.02, 1],
  [1, 2, 1.05, 1.05],
  [0, 1, 0.95, 1.05],
  // palm
  [0, 5, 0.9, 1.08],
  [0, 9, 0.95, 1.08],
  [0, 13, 0.95, 1.08],
  [0, 17, 0.95, 1.12],
  [5, 9, 1.02, 1.02],
  [9, 13, 1.02, 1.02],
  [13, 17, 1.02, 1.02],
  // the web between thumb and forefinger
  [2, 5, 0.8, 0.85],
  [1, 5, 0.95, 0.9],
];

/** The forearm is not tracked: it is carried on from the palm. */
const FOREARM_LENGTH = 150;
export const LIMB_COUNT = LIMBS.length + 1;
/** The limbs that make up the flat of the hand: the palm's bones and the line of its knuckles. */
export const FLAT_LIMBS = { from: 16, to: 23 } as const;

/**
 * The hand as solid limbs.
 * @param scale Its size against an adult's.
 * @param further How many times as far away as it is seen each point was put.
 */
export function limbsOf(
  points: readonly Vector3[],
  scale: number,
  further: readonly number[] = [],
): Limb[] {
  const limbs: Limb[] = LIMBS.map(([a, b, thickerA, thickerB]) => ({
    from: points[a]!,
    to: points[b]!,
    fromRadius: THICKNESS[a]! * thickerA * scale,
    toRadius: THICKNESS[b]! * thickerB * scale,
    further: [further[a] ?? 1, further[b] ?? 1],
  }));
  const wrist = points[WRIST]!;
  const back = wrist
    .clone()
    .sub(points[9]!.clone().add(points[13]!).multiplyScalar(0.5))
    .setLength(FOREARM_LENGTH * scale);
  limbs.push({
    from: wrist,
    to: wrist.clone().add(back),
    fromRadius: 24 * scale,
    toRadius: 33 * scale,
  });
  return limbs;
}
