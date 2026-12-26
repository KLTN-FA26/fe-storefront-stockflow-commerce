import { PAINTED_ALPHA, type PixelImage, type Rgb } from "./cutout-pixels";
import type { PictureKind } from "./picture-kind";
import { clamp01, leastSlope, lightOf, slopeAt, type ToneMap } from "./tone-map";

// A picture in one ink. A press lays an ink or leaves the paper, so every place of the picture is one or the other.

/** How much ink: at the least only the darkest places take it, at the most nearly all of them. */
export const INK_AMOUNT = { min: 1, max: 10, default: 6 } as const;

/** `amount` of ink; `inverse`: the light places take it instead of the dark ones. */
export type InkSetting = { amount: number; inverse: boolean };

const LEAST_LIMIT = 0.176;
const LIMIT_STEP = 0.076;
/** A dot of ink, or a hole in it, smaller than this share of the picture is noise no plate holds. */
const SPECK_SHARE = 0.00002;
const MIN_SPECK_PIXELS = 9;

/** Pixels done between two stops, so that the page can answer in between. */
const SLICE = 400_000;

/** Turns dots of ink into paper, and holes in it into ink, where they are too small to print. */
function* dropSpecks(alpha: Uint8ClampedArray, { solid, width }: ToneMap): Generator<void, void> {
  const total = solid.length;
  const most = Math.max(MIN_SPECK_PIXELS, total * SPECK_SHARE);
  const done = new Uint8Array(total);
  const queue = new Int32Array(total);
  const inked = (i: number) => alpha[i * 4 + 3]! >= PAINTED_ALPHA;
  for (let start = 0; start < total; start++) {
    if (start % SLICE === 0) yield;
    if (done[start] || solid[start]! < PAINTED_ALPHA) continue;
    const ink = inked(start);
    let tail = 0;
    queue[tail++] = start;
    done[start] = 1;
    const reach = (i: number) => {
      if (done[i] || solid[i]! < PAINTED_ALPHA || inked(i) !== ink) return;
      done[i] = 1;
      queue[tail++] = i;
    };
    for (let head = 0; head < tail; head++) {
      const i = queue[head]!;
      const x = i % width;
      if (x > 0) reach(i - 1);
      if (x < width - 1) reach(i + 1);
      if (i >= width) reach(i - width);
      if (i + width < total) reach(i + width);
    }
    if (tail >= most) continue;
    for (let k = 0; k < tail; k++) {
      const i = queue[k]!;
      alpha[i * 4 + 3] = ink ? 0 : solid[i]!;
    }
  }
}

const limitOf = (amount: number) => LEAST_LIMIT + LIMIT_STEP * (amount - INK_AMOUNT.min);

/**
 * The picture in `ink`: solid where it is laid, see-through where the paper stays, an edge one px soft between. In
 * slices like `readTones`.
 */
export function* layInk(
  tones: ToneMap,
  { amount, inverse }: InkSetting,
  ink: Rgb,
): Generator<void, PixelImage> {
  const { seen, solid, width, height } = tones;
  const data = new Uint8ClampedArray(width * height * 4);
  const limit = limitOf(amount);
  const least = leastSlope(Math.sqrt(seen.length));
  for (let i = 0, p = 0; i < seen.length; i++, p += 4) {
    if (i % SLICE === 0) yield;
    data[p] = ink[0];
    data[p + 1] = ink[1];
    data[p + 2] = ink[2];
    if (solid[i] === 0) continue;
    const off = limit - seen[i]!;
    let cover = off > 0 ? 1 : 0;
    if (Math.abs(off) < 0.5) {
      // Near the limit an edge is soft over one px; an even colour right at it is still the one or the other.
      const slope = slopeAt(seen, i, width);
      if (slope >= least) cover = clamp01(0.5 + off / slope);
    }
    data[p + 3] = Math.round((inverse ? 1 - cover : cover) * solid[i]!);
  }
  yield* dropSpecks(data, tones);
  return { data, width, height };
}

/** The share of the picture a photograph starts with in ink: a dark one takes less of it, a pale one more. */
const PHOTO_COVER = 0.45;
const PHOTO_AMOUNTS = [3, 4, 5, 6, 7, 8] as const;
/** With less than this inked there is nothing to see: what the picture shows is light. */
const NOTHING = 0.02;

function photoAmount(cover: (amount: number) => number): number {
  const off = (amount: number) => Math.abs(cover(amount) - PHOTO_COVER);
  return PHOTO_AMOUNTS.reduce<number>(
    (best, next) => (off(next) < off(best) ? next : best),
    INK_AMOUNT.default,
  );
}

/** What a drawing is tried with, the default first: another one has to be better than it, not as good. */
const DRAWING_AMOUNTS = [INK_AMOUNT.default, 7, 5, 8, 4, 9, 3] as const;
/** How much more of its edges another amount has to keep, and the ink on its light places. */
const BETTER = { amount: 0.03, inverse: 0.1 } as const;
/** Two places so many px apart on the small copy lie on either side of an edge, soft as it is. */
const APART = 3;
/** Every other px tells as much as every one. */
const STRIDE = 2;
/** So much difference in light is an edge the eye sees, so little is one even colour. */
const EDGE = 0.08;
const EVEN = 0.02;
/** What a line the drawing has not costs: as much as one of its pale edges is worth. */
const OWN_LINE = 0.3;

/**
 * The amount that keeps the most of the drawing's own edges and draws the fewest lines of its own, and the share of the
 * edges it keeps. An orange ring round a cream disc then stays a ring: at a lesser amount all there is of it in one ink
 * is a thin line where the two meet.
 */
function bestAmount(tones: ToneMap, small: PixelImage, inverse: boolean) {
  const { data, width, height } = small;
  const { seen, solid } = tones;
  const limits = DRAWING_AMOUNTS.map(limitOf);
  const kept = limits.map(() => 0);
  let edges = 0;

  const scale = tones.width / width;
  const nothing = inverse ? 0 : 1; // no ink there at any amount
  const placeAt = (x: number, y: number) => {
    const row = Math.min(tones.height - 1, Math.floor((y + 0.5) * scale));
    const i = row * tones.width + Math.min(tones.width - 1, Math.floor((x + 0.5) * scale));
    const p = (y * width + x) * 4;
    const alpha = (data[p + 3] ?? 0) / 255;
    const painted = solid[i]! >= PAINTED_ALPHA;
    // `light`: on white paper.
    return {
      painted,
      tone: painted ? seen[i]! : nothing,
      light: alpha * lightOf(data, p) + 1 - alpha,
    };
  };
  type Place = ReturnType<typeof placeAt>;
  const compare = (a: Place, b: Place) => {
    const step = Math.abs(a.light - b.light);
    // The outline of white letters on nothing is no edge on white paper, and no line of its own either.
    if (step < EDGE && (step > EVEN || a.painted !== b.painted)) return;
    if (step >= EDGE) edges += step;
    limits.forEach((limit, k) => {
      if (a.tone < limit !== b.tone < limit) kept[k]! += step >= EDGE ? step : -OWN_LINE;
    });
  };
  for (let y = 0; y + APART < height; y += STRIDE) {
    for (let x = 0; x + APART < width; x += STRIDE) {
      const place = placeAt(x, y);
      compare(place, placeAt(x + APART, y));
      compare(place, placeAt(x, y + APART));
    }
  }
  let best = 0;
  kept.forEach((value, k) => {
    if (value > kept[best]! + BETTER.amount * edges) best = k;
  });
  return { amount: DRAWING_AMOUNTS[best]!, share: edges === 0 ? 0 : kept[best]! / edges };
}

/**
 * How a drawing starts. Dark letters on a coloured badge are a badge too with the ink on what is light: the letters are
 * its holes. `light`: that is what the drawing itself shows.
 */
function drawingStart(tones: ToneMap, small: PixelImage, light: boolean): InkSetting {
  const turned = bestAmount(tones, small, true);
  if (light) return { amount: turned.amount, inverse: true };
  const plain = bestAmount(tones, small, false);
  return turned.share > plain.share + BETTER.inverse
    ? { amount: turned.amount, inverse: true }
    : { amount: plain.amount, inverse: false };
}

/** The setting a picture starts with, so that what it shows is seen before the slider is touched; `small`: its copy. */
export function startSetting(
  tones: ToneMap,
  { photo, light }: PictureKind,
  small: PixelImage,
): InkSetting {
  const { seen, solid } = tones;
  const cover = (amount: number) => {
    const limit = limitOf(amount);
    let painted = 0;
    let inked = 0;
    for (let i = 0; i < seen.length; i++) {
      if (solid[i]! < PAINTED_ALPHA) continue;
      painted++;
      if (seen[i]! < limit) inked++;
    }
    return painted === 0 ? 0 : inked / painted;
  };
  const start = photo
    ? { amount: photoAmount(cover), inverse: false }
    : drawingStart(tones, small, light);
  return start.inverse || cover(start.amount) >= NOTHING ? start : { ...start, inverse: true };
}
