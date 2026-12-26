import type { SmallPicture } from "./room";

/**
 * What white looks like in this room, to this camera. Skin tells how strong the light is, but its own colour differs from one
 * person to the next, so it says little of the light's. Most rooms have something white or grey in them, a wall, a door, a
 * sheet of paper, and white paper in the hand has to look as white as that: neither yellower nor bluer.
 */
export type Whites = {
  /** Its colour, linear, its brightness being one. */
  colour: [number, number, number];
  /** How sure that is, 0 to 1. */
  sure: number;
};

/** Every how many pixels of the small picture one is looked at. */
const STEP = 4;
/** White things are among the bright ones: at least so much of the brightness that only a twentieth of the picture passes. */
const BRIGHT = 0.45;
/** Darker than this, linear, a camera's colours are mostly its own noise. */
const DARK = 0.12;
/** So far apart, of the strongest, are the colours of something that is still taken for white. */
const PALE = 0.24;
/** Of 255: where a camera cuts a colour off, it is no longer the thing's. */
const CUT = 252;
/** So much of the picture is needed to begin to believe it, and to be sure. */
const SHARE = { from: 0.03, sure: 0.12 } as const;

export function whitesOf({ data, width, height }: SmallPicture, linear: Float32Array): Whites {
  const lumas: number[] = [];
  const pale: [number, number, number, number][] = [];
  for (let y = STEP >> 1; y < height; y += STEP)
    for (let x = STEP >> 1; x < width; x += STEP) {
      const o = 4 * (y * width + x);
      const [r, g, b] = [data[o]!, data[o + 1]!, data[o + 2]!].map((v) => linear[v]!) as [
        number,
        number,
        number,
      ];
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      lumas.push(luma);
      const most = Math.max(r, g, b);
      if (Math.max(data[o]!, data[o + 1]!, data[o + 2]!) > CUT) continue;
      if (luma > DARK && most - Math.min(r, g, b) < PALE * most) pale.push([r, g, b, luma]);
    }
  const bright = BRIGHT * lumas.sort((a, b) => a - b)[Math.floor(lumas.length * 0.95)]!;
  const sum = [0, 0, 0, 0];
  let count = 0;
  for (const one of pale) {
    if (one[3] < bright) continue;
    count++;
    one.forEach((value, k) => (sum[k]! += value));
  }
  const share = (count / lumas.length - SHARE.from) / (SHARE.sure - SHARE.from);
  if (share <= 0) return { colour: [1, 1, 1], sure: 0 };
  const [r, g, b, luma] = sum as [number, number, number, number];
  return { colour: [r / luma, g / luma, b / luma], sure: Math.min(share, 1) };
}
