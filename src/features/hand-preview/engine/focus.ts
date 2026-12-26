import { FINGERS, JOINTS, THICKNESS, THUMB } from "./hand";

import type { SmallPicture } from "./room";

/**
 * How far the camera spreads a point where the hand is, in pixels of its own picture. A webcam's lens is sharp at one
 * distance only, and in a dim room its pictures are softer still: what is laid into the hand has to be just as soft. It is
 * read off the hand's own outline.
 */

/** A square of the picture in its own pixels. */
export type Patch = SmallPicture & { left: number; top: number };

/** How wide that square is, and round which of the hand's points it is taken, one after the other. */
const ACROSS = 128;
const ROUND = [7, 19, 5, 15, 3, 11] as const;

/** Where to take the square of the next picture, going by the hand in the one before. */
export function patchOf(points: Float32Array, turn: number, width: number, height: number) {
  const i = ROUND[turn % ROUND.length]!;
  const corner = (middle: number, long: number) =>
    Math.round(Math.min(Math.max(middle * long - ACROSS / 2, 0), Math.max(long - ACROSS, 0)));
  return {
    left: corner(points[3 * i]!, width),
    top: corner(points[3 * i + 1]!, height),
    across: Math.min(ACROSS, width, height),
  };
}

const BONES = [THUMB, ...FINGERS].flatMap((joints) =>
  joints.slice(1).map((joint, i) => [joints[i]!, joint] as const),
);
/** An adult's palm: across the knuckles, and from the wrist to the middle one, millimetres. */
const [ACROSS_PALM, ALONG_PALM] = [60, 94];
/** An edge counts from this step on, of 255; what looks like one but goes on beside it is a pattern. */
const STEP = 40;
const CLEAN = 1.35;
/** So many edges are needed, and of them the sharper third tells: the others are moved, or shaded too. */
const ENOUGH = 10;
const SHARPER = 0.35;
/** What reading between the pixels and over two of them adds to the spread, squared. */
const READING = 0.5;

/** @param points The tracker's points of the hand as shares of the picture that is `width` by `height`. */
export function spreadOf(
  patch: Patch,
  points: Float32Array,
  width: number,
  height: number,
): number | undefined {
  const at = Array.from({ length: JOINTS }, (_, i) => ({
    x: points[3 * i]! * width - patch.left - 0.5,
    y: points[3 * i + 1]! * height - patch.top - 0.5,
  }));
  const far = (a: number, b: number) => Math.hypot(at[a]!.x - at[b]!.x, at[a]!.y - at[b]!.y);
  const perMm = Math.max(far(5, 17) / ACROSS_PALM, far(0, 9) / ALONG_PALM);
  const found: number[] = [];
  for (const [a, b] of BONES) {
    const [from, to, long] = [at[a]!, at[b]!, far(a, b)];
    if (long < 6) continue;
    const [nx, ny] = [-(to.y - from.y) / long, (to.x - from.x) / long];
    for (let t = 0.1; t < 1; t += Math.max(3 / long, 0.1)) {
      const [x, y] = [from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t];
      const radius = (THICKNESS[a]! + (THICKNESS[b]! - THICKNESS[a]!) * t) * perMm;
      for (const side of [-1, 1]) {
        const one = edgeOn(patch, x, y, side * nx, side * ny, radius);
        if (one !== undefined) found.push(one);
      }
    }
  }
  if (found.length < ENOUGH) return undefined;
  return found.sort((a, b) => a - b)[Math.floor(found.length * SHARPER)];
}

/** The spread of the clearest edge on the way out of a finger, from its bone on; nothing where there is no clean one. */
function edgeOn(patch: Patch, x: number, y: number, nx: number, ny: number, radius: number) {
  const [first, last] = [Math.max(radius * 0.6 - 7, 0), radius * 1.7 + 7];
  const line: number[] = [];
  for (let d = first; d <= last; d++) {
    const luma = lumaAt(patch, x + nx * d, y + ny * d);
    if (luma === undefined) return undefined;
    line.push(luma);
  }
  let [most, where] = [0, 0];
  for (let i = 7; i < line.length - 7; i++) {
    const slope = Math.abs(line[i + 1]! - line[i - 1]!) / 2;
    if (slope > most) [most, where] = [slope, i];
  }
  if (!where) return undefined;
  const mean = (from: number) => (line[from]! + line[from + 1]! + line[from + 2]!) / 3;
  const step = Math.abs(mean(where + 4) - mean(where - 6));
  if (step < STEP) return undefined;
  let all = 0;
  for (let i = where - 6; i < where + 6; i++) all += Math.abs(line[i + 1]! - line[i]!);
  if (all > CLEAN * step) return undefined;
  // the steepest place of a spread edge is its height over the spread and the root of two pi
  return Math.sqrt(Math.max((step / (2.507 * most)) ** 2 - READING, 0.04));
}

/** The side of the little squares by which the grain is judged, and which share of them is flatter than the one that tells. */
const SQUARE = 8;
const FLATTER = 0.15;

/**
 * How strong the finest of the camera's grain is here, of 255: how far a pixel lies off its four neighbours where the
 * picture is flattest. How a picture changes from one to the next does not tell it, for a camera smooths its pictures.
 */
export function sandOf({ data, width, height }: SmallPicture): number | undefined {
  const luma = (o: number) => 0.299 * data[o]! + 0.587 * data[o + 1]! + 0.114 * data[o + 2]!;
  const found: number[] = [];
  for (let top = 1; top + SQUARE < height; top += SQUARE)
    for (let left = 1; left + SQUARE < width; left += SQUARE) {
      let [mean, off] = [0, 0];
      for (let y = top; y < top + SQUARE; y++)
        for (let x = left; x < left + SQUARE; x++) {
          const o = 4 * (y * width + x);
          const own = luma(o);
          const round = luma(o - 4) + luma(o + 4) + luma(o - 4 * width) + luma(o + 4 * width);
          mean += own;
          off += (own - round / 4) ** 2;
        }
      mean /= SQUARE * SQUARE;
      if (mean > 45 && mean < 190) found.push(Math.sqrt(off / (1.25 * SQUARE * SQUARE)));
    }
  if (found.length < 40) return undefined;
  return found.sort((a, b) => a - b)[Math.floor(found.length * FLATTER)];
}

function lumaAt({ data, width, height }: Patch, x: number, y: number): number | undefined {
  const [left, top] = [Math.floor(x), Math.floor(y)];
  if (left < 0 || top < 0 || left + 1 >= width || top + 1 >= height) return undefined;
  const [u, v] = [x - left, y - top];
  const one = (col: number, row: number) => {
    const o = 4 * (row * width + col);
    return 0.299 * data[o]! + 0.587 * data[o + 1]! + 0.114 * data[o + 2]!;
  };
  const upper = one(left, top) * (1 - u) + one(left + 1, top) * u;
  const lower = one(left, top + 1) * (1 - u) + one(left + 1, top + 1) * u;
  return upper * (1 - v) + lower * v;
}
