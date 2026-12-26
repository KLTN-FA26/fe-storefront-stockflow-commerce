/** Straight-alpha RGBA pixels, as a canvas `ImageData` holds them. */
export type PixelImage = { data: Uint8ClampedArray<ArrayBuffer>; width: number; height: number };

export type Rgb = readonly [number, number, number];

const channel = (hex: string, at: number) => Number.parseInt(hex.slice(at, at + 2), 16);

/** `#RRGGBB` as its three channels. */
export const rgbOf = (hex: string): Rgb => [channel(hex, 1), channel(hex, 3), channel(hex, 5)];

export type RemovalOptions = {
  colour: Rgb;
  /** How far (largest channel difference) from the ground's colour still counts as ground. */
  strength: number;
  /** Take the ground's colour out of what the subject encloses too: the hole of an "O". */
  inside: boolean;
  /** Take the subject's soft shadow on the ground out too. */
  shadow: boolean;
};

export const PAINTED_ALPHA = 128;

/** How far off its colour noise takes a pixel, at the least: JPEG's is widest beside a sharp edge. */
const MIN_NOISE = 48;
export const noiseOf = ({ strength }: RemovalOptions) => Math.max(MIN_NOISE, 2 * strength);

/** What the cut makes of each pixel; from 2 on, a kept one that many steps from a removed one less one. */
export const KEPT = 0;
export const REMOVED = 1;
/** Taken out as the subject's shadow on the ground. */
export const SHADED = 255;
export const isCut = (state: number) => state === REMOVED || state === SHADED;

/** The largest channel difference between pixel `i` and `colour`. */
export function distance(data: Uint8ClampedArray, i: number, colour: Rgb): number {
  const p = i * 4;
  return Math.max(
    Math.abs((data[p] ?? 0) - colour[0]),
    Math.abs((data[p + 1] ?? 0) - colour[1]),
    Math.abs((data[p + 2] ?? 0) - colour[2]),
  );
}

/** Every pixel of the image's border. */
export function borderOf({ width, height }: PixelImage): number[] {
  const border: number[] = [];
  for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) border.push(y * width, y * width + width - 1);
  return border;
}

/** Calls `visit` with each of the up to four neighbours of `i`. */
export function eachNeighbour(
  i: number,
  width: number,
  total: number,
  visit: (next: number) => void,
) {
  const x = i % width;
  if (x > 0) visit(i - 1);
  if (x < width - 1) visit(i + 1);
  if (i >= width) visit(i - width);
  if (i + width < total) visit(i + width);
}
