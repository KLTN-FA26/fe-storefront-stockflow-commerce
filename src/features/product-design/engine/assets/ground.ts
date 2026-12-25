import { borderOf, distance, PAINTED_ALPHA, type PixelImage, type Rgb } from "./cutout-pixels";
import { hasGreyShape } from "./grey-shape";

/** What an image lies on, read on its border. */
export type Ground =
  /** `greyShapes`: the subject has some of its own, so its shadow cannot be told from it. */
  | { kind: "plain"; colour: Rgb; strength: number; greyShapes: boolean }
  /** The border is see-through already. */
  | { kind: "transparent" }
  /** No one colour runs round the border: a photo, a pattern, a picture to the edge. */
  | { kind: "none" };

/** The strength on a clean border: over JPEG's noise, under the palest inks. */
const CLEAN_STRENGTH = 24;
const MAX_READ_STRENGTH = 60;
/** The border pixels nearest its colour that say how noisy it is; the rest are the subject touching the edge. */
const QUIET_SHARE = 0.9;
/** The least share of the border within reach of its colour for it to be a ground. */
const PLAIN_SHARE = 0.6;
const BUCKET_BITS = 4;

const meanColour = (data: Uint8ClampedArray, pixels: readonly number[]): Rgb => {
  const sum = [0, 0, 0];
  for (const i of pixels) for (let c = 0; c < 3; c++) sum[c]! += data[i * 4 + c] ?? 0;
  const mean = (c: number) => Math.round((sum[c] ?? 0) / pixels.length);
  return [mean(0), mean(1), mean(2)];
};

/**
 * The plain ground an image lies on, and the strength that takes it out: read it on the image at its stored size, for
 * a smaller copy has less noise than the image itself.
 */
export function readGround(image: PixelImage): Ground {
  const { data } = image;
  const border = borderOf(image);
  const painted = border.filter((i) => (data[i * 4 + 3] ?? 0) >= PAINTED_ALPHA);
  if (painted.length * 2 < border.length) return { kind: "transparent" };

  const buckets = new Map<number, number[]>();
  for (const i of painted) {
    let key = 0;
    for (let c = 0; c < 3; c++) {
      key = (key << BUCKET_BITS) | ((data[i * 4 + c] ?? 0) >> (8 - BUCKET_BITS));
    }
    const bucket = buckets.get(key);
    if (bucket) bucket.push(i);
    else buckets.set(key, [i]);
  }
  const most = [...buckets.values()].reduce((a, b) => (b.length > a.length ? b : a));
  // Twice: a ground that shades across the image spans several buckets, and its middle is not the fullest one's.
  let colour = meanColour(data, most);
  let near: number[] = [];
  for (let pass = 0; pass < 2; pass++) {
    near = painted.filter((i) => distance(data, i, colour) <= MAX_READ_STRENGTH);
    if (near.length < PLAIN_SHARE * border.length) return { kind: "none" };
    colour = meanColour(data, near);
  }
  const spread = near.map((i) => distance(data, i, colour)).sort((a, b) => a - b);
  const quiet = spread[Math.floor((spread.length - 1) * QUIET_SHARE)] ?? 0;
  return {
    kind: "plain",
    colour,
    strength: Math.min(MAX_READ_STRENGTH, CLEAN_STRENGTH + quiet),
    greyShapes: hasGreyShape(image, colour),
  };
}
