import { blurred } from "./blur";
import { PAINTED_ALPHA, type PixelImage } from "./cutout-pixels";

// How each place of a picture stands out from what is round it: a gold letter reads light on brown and dark on cream.
// Its light alone would not tell, and one ink has nothing else to say it with (`one-ink.ts`).

/** How light each place reads against its surroundings, 0 to 1, and how solid the picture is there. */
export type ToneMap = { seen: Float32Array; solid: Uint8Array; width: number; height: number };

/** Reaches as shares of the picture's own size: its noise, what is round a place in a drawing, and in a photograph. */
const FINE = 1 / 900;
const AROUND = { photo: 1 / 22, drawing: 1 / 64 } as const;
/** A photograph's faces keep their shades; a drawing's flat colours are told apart by their edges. */
const CONTRAST = { photo: 0.55, drawing: 0.95 } as const;

/** The darkest and lightest hundredth are taken as black and white, whatever the light it was photographed in. */
const TAIL = 0.01;
const BINS = 1024;
/** A part no more varied than this has one colour: all of it is ink. */
const ONE_COLOUR = 0.18;
/** With this share see-through, the picture is a cut-out: its parts stand on the paper themselves. */
const CUT_OUT_SHARE = 0.005;

/** The light of the pixel at `p`, 0 to 1, by its own colour. */
export const lightOf = (data: Uint8ClampedArray, p: number) =>
  (0.2126 * (data[p] ?? 0) + 0.7152 * (data[p + 1] ?? 0) + 0.0722 * (data[p + 2] ?? 0)) / 255;

export const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value);

/** The values under which `TAIL` of the counted ones lie, from below and from above. */
function tails(counts: Uint32Array, total: number): [low: number, high: number] {
  const least = total * TAIL;
  const bins = counts.length;
  let low = 0;
  for (let sum = counts[0] ?? 0; low < bins - 1 && sum <= least;) sum += counts[++low] ?? 0;
  let high = bins - 1;
  for (let sum = counts[high] ?? 0; high > low && sum <= least;) sum += counts[--high] ?? 0;
  return [low / (bins - 1), high / (bins - 1)];
}

const binOf = (light: number) => Math.min(BINS - 1, Math.max(0, Math.round(light * (BINS - 1))));

/** Spreads the picture's light over the whole range. */
function stretchWhole(light: Float32Array) {
  const counts = new Uint32Array(BINS);
  for (const value of light) counts[binOf(value)]!++;
  const [low, high] = tails(counts, light.length);
  const range = Math.max(high - low, 0.05);
  for (let i = 0; i < light.length; i++) light[i] = clamp01((light[i]! - low) / range);
}

/**
 * The same for a cut-out, part by part: a white letter and a red mark side by side on nothing are both what the logo
 * shows, while the white inside a red badge is its hole.
 */
function stretchParts(light: Float32Array, solid: Uint8Array, width: number) {
  const total = light.length;
  const seen = new Uint8Array(total);
  const queue = new Int32Array(total);
  const counts = new Uint32Array(BINS);
  for (let start = 0; start < total; start++) {
    if (seen[start] || solid[start]! < PAINTED_ALPHA) continue;
    let tail = 0;
    queue[tail++] = start;
    seen[start] = 1;
    counts.fill(0);
    const reach = (i: number) => {
      if (seen[i] || solid[i]! < PAINTED_ALPHA) return;
      seen[i] = 1;
      queue[tail++] = i;
    };
    for (let head = 0; head < tail; head++) {
      const i = queue[head]!;
      counts[binOf(light[i]!)]!++;
      const x = i % width;
      if (x > 0) reach(i - 1);
      if (x < width - 1) reach(i + 1);
      if (i >= width) reach(i - width);
      if (i + width < total) reach(i + width);
    }
    const [low, high] = tails(counts, tail);
    const range = high - low;
    for (let k = 0; k < tail; k++) {
      const i = queue[k]!;
      light[i] = range < ONE_COLOUR ? 0 : clamp01((light[i]! - low) / range);
    }
  }
}

/**
 * What changes less than this from px to px, on a picture `n` px a side, is even: ink ends there at once and never
 * fades into a grey, which would be a second tone.
 */
export const leastSlope = (n: number) => 4 / n;

/** How fast `values` change at `i`, per px. */
export function slopeAt(values: Float32Array | Uint8Array, i: number, width: number): number {
  const x = i % width;
  const left = x > 0 ? i - 1 : i;
  const right = x < width - 1 ? i + 1 : i;
  const up = i >= width ? i - width : i;
  const down = i + width < values.length ? i + width : i;
  return Math.hypot(values[right]! - values[left]!, values[down]! - values[up]!) / 2;
}

/** `alpha` with its soft shadows and veils cut to solid or nothing; the smooth edge of a shape stays as it is. */
function hardened(alpha: Uint8Array, width: number): Uint8Array {
  const least = 255 * leastSlope(Math.sqrt(alpha.length));
  return alpha.map((value, i) => {
    if (value === 0 || value === 255) return value;
    const slope = Math.max(2 * slopeAt(alpha, i, width), least);
    return Math.round(255 * clamp01(0.5 + (value - 127.5) / slope));
  });
}

/**
 * Reads the picture for one ink, in slices (`yield`): on the page's own thread a large one takes a few tenths of a
 * second. `layInk` then answers every setting from what is read here.
 */
export function* readTones(image: PixelImage, photo: boolean): Generator<void, ToneMap> {
  const { data, width, height } = image;
  const total = width * height;
  const light = new Float32Array(total);
  const solid = new Uint8Array(total);
  let clear = 0;
  for (let i = 0; i < total; i++) {
    const alpha = data[i * 4 + 3] ?? 0;
    solid[i] = alpha;
    if (alpha < PAINTED_ALPHA) clear++;
    // Its own colour, not the one it shows on white: a letter's soft edge is as dark as the letter.
    light[i] = alpha === 0 ? 1 : lightOf(data, i * 4);
  }
  yield;
  const cutOut = clear > CUT_OUT_SHARE * total;
  if (cutOut) stretchParts(light, solid, width);
  else stretchWhole(light);
  yield;

  const kind = photo ? "photo" : "drawing";
  const size = Math.sqrt(total);
  let fine: Float32Array;
  let around: Float32Array;
  if (cutOut) {
    // Only what is painted counts: the nothing round a letter says nothing about the letter.
    const weight = new Float32Array(total);
    for (let i = 0; i < total; i++) {
      weight[i] = solid[i]! < PAINTED_ALPHA ? 0 : 1;
      light[i]! *= weight[i]!;
    }
    const share = function* (sigma: number): Generator<void, Float32Array> {
      const sum = yield* blurred(light, width, height, sigma);
      const parts = yield* blurred(weight, width, height, sigma);
      for (let i = 0; i < total; i++) sum[i] = parts[i]! > 1e-3 ? sum[i]! / parts[i]! : 1;
      return sum;
    };
    fine = yield* share(Math.max(size * FINE, 1));
    around = yield* share(size * AROUND[kind]);
  } else {
    fine = yield* blurred(light, width, height, size * FINE);
    around = yield* blurred(light, width, height, size * AROUND[kind]);
  }
  const seen = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    seen[i] = clamp01(fine[i]! + CONTRAST[kind] * (fine[i]! - around[i]!));
  }
  return { seen, solid: cutOut ? hardened(solid, width) : solid, width, height };
}

/** Runs a reading to its end in one go. */
export function finish<T>(steps: Generator<void, T>): T {
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}
