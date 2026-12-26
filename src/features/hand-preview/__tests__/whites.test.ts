import { describe, expect, it } from "vitest";

import { whitesOf } from "../engine/whites";

import type { SmallPicture } from "../engine/room";

const [W, H] = [160, 96];
const LINEAR = Float32Array.from({ length: 256 }, (_, i) =>
  i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4,
);
type Patch = readonly [share: number, r: number, g: number, b: number];

/** A picture of patches one above the other, each with its share of the height. */
function room(...patches: readonly Patch[]): SmallPicture {
  const data = new Uint8ClampedArray(4 * W * H);
  let row = 0;
  for (const [share, r, g, b] of patches)
    for (const end = row + Math.round(share * H); row < end; row++)
      for (let x = 0; x < W; x++) data.set([r, g, b, 255], 4 * (row * W + x));
  return { data, width: W, height: H };
}
const DOOR: Patch = [0.5, 70, 45, 25];

describe("what white looks like in a room", () => {
  it("is told by a wall, with the lamp's colour on it", () => {
    const { colour, sure } = whitesOf(room([0.5, 230, 222, 210], DOOR), LINEAR);
    const [r, g, b] = colour;
    expect(sure).toBe(1);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
    expect(0.2126 * r + 0.7152 * g + 0.0722 * b).toBeCloseTo(1, 5);
  });

  it("is hardly known from a little of it", () => {
    const { sure } = whitesOf(room([0.06, 220, 220, 220], [0.94, 70, 45, 25]), LINEAR);
    expect(sure).toBeGreaterThan(0);
    expect(sure).toBeLessThan(0.6);
  });

  it("is not told by colours, by what is burnt out, or by something grey in a brighter room", () => {
    for (const picture of [
      room([1, 190, 130, 70]),
      room([0.5, 255, 255, 250], DOOR),
      room([0.4, 110, 110, 110], [0.6, 120, 200, 255]),
    ])
      expect(whitesOf(picture, LINEAR)).toEqual({ colour: [1, 1, 1], sure: 0 });
  });
});
