import { describe, expect, it } from "vitest";

import { USUAL } from "../engine/grain";
import { CameraWatch } from "../engine/watch";

import type { SmallPicture } from "../engine/room";

const [W, H] = [320, 180];
const NOWHERE = { x: 0, y: 0, z: 0, w: 0 };

/** A room of soft stripes, `light` times as bright, its left part gone `shift` pixels, under this much grain. */
function room(light: number, { shift = 0, grain = 0, seed = 1 } = {}): SmallPicture {
  const data = new Uint8ClampedArray(4 * W * H);
  let state = seed;
  const next = () => (state = (state * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const from = x < W * 0.35 ? x + shift : x;
      const linear = light * (0.22 + 0.13 * Math.sin(from / 9) * Math.cos(y / 13));
      const value = 255 * (1.055 * linear ** (1 / 2.4) - 0.055);
      const off = grain * 3.46 * next();
      const o = 4 * (y * W + x);
      data[o] = value + off;
      data[o + 1] = value * 0.9 + off;
      data[o + 2] = value * 0.8 + off;
    }
  return { data, width: W, height: H };
}

/** A bare grey wall under this much grain, with a striped curtain before the left three fifths of it that sways. */
function curtain({ grain = 0, seed = 1, shift = 0 }): SmallPicture {
  const data = new Uint8ClampedArray(4 * W * H);
  let state = seed;
  const next = () => (state = (state * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const value = x < 0.6 * W ? 110 + 45 * Math.sin((x + shift) / 3) : 120;
      const o = 4 * (y * W + x);
      data.fill(value + grain * 3.46 * next(), o, o + 3);
    }
  return { data, width: W, height: H };
}

describe("what the camera does by itself", () => {
  it("is noticed when it makes its picture brighter, once and by how much", () => {
    const watch = new CameraWatch();
    expect(watch.see(room(1), NOWHERE, 0.1)).toEqual([1, 1, 1]);
    const [r, g, b] = watch.see(room(1.25), NOWHERE, 0.1);
    for (const one of [r, g, b]) expect(one).toBeCloseTo(1.25, 1);
    expect(watch.see(room(1.25), NOWHERE, 0.1)).toEqual([1, 1, 1]);
  });

  it("is not made up from somebody moving about", () => {
    const watch = new CameraWatch();
    watch.see(room(1), NOWHERE, 0.1);
    for (let i = 1; i < 20; i++)
      expect(watch.see(room(1, { shift: 3 * i }), NOWHERE, 0.1)).toEqual([1, 1, 1]);
  });

  it("covers a dim room with more grain than a bright one", () => {
    const grainOf = (grain: number) => {
      const watch = new CameraWatch();
      for (let i = 1; i < 14; i++)
        watch.see(room(1, { grain, seed: 7 * i, shift: i }), NOWHERE, 0.6);
      return watch.grain.soft;
    };
    const [calm, usual, rough] = [0.25, 1, 2.5].map((times) => grainOf(times * USUAL.soft));
    expect(usual).toBeGreaterThan(0.75);
    expect(usual).toBeLessThan(1.3);
    expect(rough).toBeGreaterThan(1.8 * usual!);
    expect(calm).toBeLessThan(0.6 * usual!);
  });

  it("does not take a pattern that moves for grain", () => {
    const watch = new CameraWatch();
    for (let i = 1; i < 14; i++)
      watch.see(curtain({ grain: USUAL.soft, seed: 7 * i, shift: 2 * i }), NOWHERE, 0.6);
    expect(watch.grain.soft).toBeGreaterThan(0.75);
    expect(watch.grain.soft).toBeLessThan(1.3);
  });

  it("has sand where it was seen, and does not lose it to a place that is not flat", () => {
    const watch = new CameraWatch();
    for (let i = 0; i < 10; i++) watch.focus({ sand: 2 * USUAL.sand }, 0.1);
    expect(watch.grain.sand).toBeCloseTo(2, 1);
    for (let i = 0; i < 5; i++) watch.focus({ sand: 4 * USUAL.sand }, 0.1);
    expect(watch.grain.sand).toBeLessThan(2.3);
    for (let i = 0; i < 30; i++) watch.focus({ sand: USUAL.sand }, 0.1);
    expect(watch.grain.sand).toBeLessThan(1.25);
  });

  it("is as sharp as was last read, within what a camera can be", () => {
    const watch = new CameraWatch();
    watch.focus({ spread: 2 }, 0.1);
    expect(watch.spread).toBe(2);
    for (let i = 0; i < 60; i++) watch.focus({ spread: 9 }, 0.1);
    expect(watch.spread).toBeLessThanOrEqual(2.3);
    watch.focus({}, 0.1);
    expect(watch.spread).toBeGreaterThan(2.2);
  });
});
