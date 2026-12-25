import {
  clamp,
  type Drawing,
  FOUR,
  grain,
  grainAt,
  placesAcross,
  type Plate,
  ROWS,
  type View,
} from "./ink";
import { type Row, rowsOf } from "./orange";

/**
 * A picture out of dots, as offset and flexo print one: each of four inks lays rows of dots, larger where its colour is
 * deeper, and each ink's rows are turned by an angle of its own, so that they gather into rosettes and not into a
 * pattern one would see. The rows are as far apart, and turned as much, as on the pictures of the opening.
 */
const TURN = 2 * Math.PI;
const INKS = [
  { ink: FOUR.yellow, angle: 0 },
  { ink: FOUR.magenta, angle: 75 },
  { ink: FOUR.cyan, angle: 15 },
  { ink: FOUR.black, angle: 45 },
] as const;

/** Over which height of the two crossed waves a share of the paper lies: from none of it to all, in 256 steps. */
let heights: Float32Array | undefined;
function heightsOf(): Float32Array {
  if (heights) return heights;
  const n = 96;
  const wave = Float32Array.from({ length: n }, (_, i) => Math.cos((TURN * i) / n));
  const all = Float32Array.from({ length: n * n }, (_, i) => wave[i % n]! + wave[(i / n) | 0]!);
  all.sort();
  heights = Float32Array.from({ length: 257 }, (_, i) => all[((1 - i / 256) * (n * n - 1)) | 0]!);
  heights[0] = 3;
  heights[256] = -3;
  return heights;
}

/** How soft the picture itself is, in its units: a dot over an edge grows smaller, it is not cut. */
const SOFT = 3.4;
const within = (inside: number) => {
  const t = clamp(0.5 + inside / SOFT);
  return t * t * (3 - 2 * t);
};

/** How much of the paper the four inks cover at a point of a row: the picture's tones, as measured on the opening's. */
function toneAt(row: Row, i: number, x: number, y: number, tone: Float32Array) {
  const down = Math.max(0, ((x - 430) * 0.9 + (y - 215) * 0.44) / 270);
  const along = clamp((x - 480) / 240);
  const peel = within(row.body[i]!);
  const upper = within(row.light[i]!);
  const lower = within(row.dark[i]!);
  const stalk = within(row.stem[i]!);
  const mix = (inBody: number, inUpper: number, inLower: number, inStalk: number) => {
    const skin = inBody * peel;
    const half = skin + (inUpper - skin) * upper;
    const leaf = half + (inLower - half) * lower;
    return leaf + (inStalk - leaf) * stalk;
  };
  tone[0] = mix(0.74 + 0.22 * Math.min(1, down), 0.74 - 0.12 * along, 0.84 - 0.04 * along, 0.9);
  tone[1] = mix(0.25 + 0.27 * down, 0.13 - 0.05 * along, 0.27 - 0.05 * along, 0.5);
  tone[2] = mix(0.015 + 0.07 * down, 0.5 - 0.12 * along, 0.74 - 0.06 * along, 0.52);
  tone[3] = mix(0.03 * down, 0.07 - 0.04 * along, 0.27 - 0.06 * along, 0.36);
}

/** A wave, looked up: `cos` at a place on the turn, and `sin` a quarter before it. */
const STEPS = 4096;
let waves: Float32Array | undefined;
const waveOf = () =>
  (waves ??= Float32Array.from({ length: STEPS }, (_, i) => Math.cos((TURN * i) / STEPS)));

export function* drawDots(
  plate: Plate,
  view: View,
  /** The first so many inks. */
  inks: number,
  /** How far apart the dots stand, in the picture's units, and how much ink a soft plate squeezes to a dot's rim. */
  { pitch, rim }: { pitch: number; rim: number },
): Drawing {
  const { width, height, data } = plate;
  const { scale } = view;
  const xs = placesAcross(plate, view);
  const rowAt = rowsOf(xs);
  const uneven = grain();
  const over = heightsOf();
  yield;
  const wave = waveOf();
  yield;
  const tone = new Float32Array(4);
  const steep = TURN / pitch / scale;
  const quarter = STEPS / 4;
  const mask = STEPS - 1;
  const turned = INKS.map(({ ink, angle }) => {
    const [c, s] = [Math.cos((angle * TURN) / 360), Math.sin((angle * TURN) / 360)];
    const takes = ink.map((value) => 1 - value / 255);
    return { takes, c: (c * STEPS) / pitch, s: (s * STEPS) / pitch };
  });
  for (let line = 0; line < height; line += 1) {
    const y = view.y + (line + 0.5) / scale;
    const row = rowAt(y);
    for (let i = 0; i < width; i += 1) {
      const x = xs[i]!;
      const at = (line * width + i) * 4;
      let red = 255;
      let green = 255;
      let blue = 255;
      if (
        row.light[i]! > -SOFT ||
        row.dark[i]! > -SOFT ||
        row.body[i]! > -SOFT ||
        row.stem[i]! > -SOFT
      ) {
        toneAt(row, i, x, y, tone);
        const rough = uneven[grainAt(line, i)]!;
        for (let k = 0; k < inks; k += 1) {
          const share = tone[k]!;
          if (share < 0.012) continue;
          const { takes, c, s } = turned[k]!;
          const a = Math.round(c * (x - 0.25) + s * (y - 0.25));
          const b = Math.round(c * (y - 0.25) - s * (x - 0.25));
          const sinA = wave[(a - quarter) & mask]!;
          const sinB = wave[(b - quarter) & mask]!;
          const rise = Math.max(0.03, steep * Math.sqrt(sinA * sinA + sinB * sinB));
          const top = over[(clamp(share + 0.02 * rough) * 256) | 0]!;
          const inside = (wave[a & mask]! + wave[b & mask]! - top) / rise;
          const ink = clamp(0.5 + inside + 0.5 * rough);
          if (ink === 0) continue;
          const lies = ink * (0.985 + 0.05 * rough - rim * Math.min(1, inside / (1.4 * scale)));
          red *= 1 - lies * takes[0]!;
          green *= 1 - lies * takes[1]!;
          blue *= 1 - lies * takes[2]!;
        }
      }
      data[at] = red;
      data[at + 1] = green;
      data[at + 2] = blue;
      data[at + 3] = 255;
    }
    if (line % ROWS === ROWS - 1) yield;
  }
}
