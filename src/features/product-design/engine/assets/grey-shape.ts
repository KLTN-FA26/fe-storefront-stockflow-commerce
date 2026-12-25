import { distance, PAINTED_ALPHA, type PixelImage, type Rgb } from "./cutout-pixels";

/** A shadow leaves at least this share of the ground's light: darker than that is a colour of the subject. */
const LEAST_LIGHT = 0.3;
/** How far a channel may be off the ground's own colour, darkened: JPEG bleeds the subject's colour into it. */
const TINT = 24;
/** What counts as "beside": 1/300 of the image, wider than a blurred edge and far narrower than a shadow's fade. */
const STRETCHES = 300;
const MIN_STRETCH = 2;
export const stretchOf = ({ width, height }: PixelImage) =>
  Math.max(MIN_STRETCH, Math.round(Math.max(width, height) / STRETCHES));

/** A grey this far off the ground, as even as paint and beside a lighter one, is the edge of a grey shape. */
const GREY_SHAPE = 48;
const EVEN = 10;
const EDGE_STEP = 30;
/** From this share of the image on, such edges are a shape or a line of type, not noise. */
const LEAST_EDGES = 0.0001;

/** Is pixel `i` the ground with less light on it? */
export function isShade({ data }: PixelImage, i: number, colour: Rgb): boolean {
  const p = i * 4;
  if ((data[p + 3] ?? 0) < PAINTED_ALPHA) return false;
  const sum = (data[p] ?? 0) + (data[p + 1] ?? 0) + (data[p + 2] ?? 0);
  const light = sum / (colour[0] + colour[1] + colour[2]);
  if (!(light >= LEAST_LIGHT && light <= 1)) return false;
  return (
    Math.abs((data[p] ?? 0) - light * colour[0]) <= TINT &&
    Math.abs((data[p + 1] ?? 0) - light * colour[1]) <= TINT &&
    Math.abs((data[p + 2] ?? 0) - light * colour[2]) <= TINT
  );
}

/** Does `test` hold for each of the up to four pixels `by` away from `i`, straight along the image? */
export function onAllSides(
  i: number,
  by: number,
  { width, height }: PixelImage,
  test: (n: number) => boolean,
): boolean {
  const x = i % width;
  return (
    (x < by || test(i - by)) &&
    (x >= width - by || test(i + by)) &&
    (i < by * width || test(i - by * width)) &&
    (i >= (height - by) * width || test(i + by * width))
  );
}

/**
 * Does the subject have a grey shape of its own (a line of grey type, a silver badge)? It is told from a shadow by its
 * edge: a shadow fades, a shape steps. Read on the image at its stored size: small type is lost on a smaller copy.
 */
export function hasGreyShape(image: PixelImage, colour: Rgb): boolean {
  const { data, width, height } = image;
  const total = width * height;
  const stretch = stretchOf(image);
  const isGrey = (i: number) => isShade(image, i, colour);
  /** By the light alone: beside a yellow or a red, JPEG tints the shadow, and that is no edge. */
  const lighter = (n: number, i: number) => {
    const [p, q] = [n * 4, i * 4];
    let sum = 0;
    for (let c = 0; c < 3; c++) sum += (data[p + c] ?? 0) - (data[q + c] ?? 0);
    return sum / 3;
  };
  const isGreyEdge = (i: number) =>
    onAllSides(i, 1, image, (n) => Math.abs(lighter(n, i)) <= EVEN && isGrey(n)) &&
    !onAllSides(i, stretch, image, (n) => !(lighter(n, i) >= EDGE_STEP && isGrey(n)));

  let edges = 0;
  for (let i = 0; i < total; i++) {
    if (distance(data, i, colour) <= GREY_SHAPE || !isGrey(i)) continue;
    if (isGreyEdge(i) && ++edges > LEAST_EDGES * total) return true;
  }
  return false;
}
