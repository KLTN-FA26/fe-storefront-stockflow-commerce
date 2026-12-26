import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { patchOf, sandOf, spreadOf } from "../engine/focus";

import { chance, handOf, LENS, seen } from "./made-up-hand";

import type { Patch } from "../engine/focus";

const hand = seen(handOf(1), new Quaternion(), new Vector3(0, 0, -420));
const points = new Float32Array(63);
for (let i = 0; i < 21; i++) {
  points[3 * i] = hand.points[2 * i]! / LENS.width;
  points[3 * i + 1] = hand.points[2 * i + 1]! / LENS.height;
}

/** The Gauss curve's sum up to here: what a spread edge looks like. */
const upTo = (x: number) => {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const poly =
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  const erf = 1 - poly * Math.exp(-x * x);
  return x < 0 ? (1 - erf) / 2 : (1 + erf) / 2;
};

/** A light finger before a dark room, with edges spread by so many pixels, under so much grain. */
function fingerAt(spread: number, grain = 0): Patch {
  // the forefinger's last joint lies in the middle of the square
  const { left, top, across } = patchOf(points, 0, LENS.width, LENS.height);
  const [a, b] = [6, 8].map((i) => [hand.points[2 * i]! - left, hand.points[2 * i + 1]! - top]) as [
    [number, number],
    [number, number],
  ];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [nx, ny] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
  const normal = chance(9);
  const data = new Uint8ClampedArray(4 * across * across).fill(255);
  for (let y = 0; y < across; y++)
    for (let x = 0; x < across; x++) {
      const off = Math.abs((x + 0.5 - a[0]) * nx + (y + 0.5 - a[1]) * ny);
      const value = 70 + 110 * upTo((20 - off) / (spread * Math.SQRT2)) + grain * normal();
      data.fill(value, 4 * (y * across + x), 4 * (y * across + x) + 3);
    }
  return { data, width: across, height: across, left, top };
}

describe("how sharp the camera is where the hand is", () => {
  it("is read off the outline of the fingers", () => {
    for (const spread of [0.9, 1.4, 2.1]) {
      const told = spreadOf(fingerAt(spread), points, LENS.width, LENS.height)!;
      expect(told).toBeGreaterThan(0.8 * spread);
      expect(told).toBeLessThan(1.2 * spread);
    }
  });

  it("is not told from a picture without an edge", () => {
    const patch = fingerAt(1);
    patch.data.fill(120);
    expect(spreadOf(patch, points, LENS.width, LENS.height)).toBeUndefined();
  });

  it("keeps its square within the picture", () => {
    const corner = new Float32Array(63).fill(0.999);
    const { left, top, across } = patchOf(corner, 3, LENS.width, LENS.height);
    expect(left + across).toBeLessThanOrEqual(LENS.width);
    expect(top + across).toBeLessThanOrEqual(LENS.height);
  });

  it("goes with how strong the finest grain is", () => {
    for (const grain of [1.5, 4]) {
      const told = sandOf(fingerAt(1.4, grain))!;
      expect(told).toBeGreaterThan(0.75 * grain);
      expect(told).toBeLessThan(1.1 * grain);
    }
    expect(sandOf(fingerAt(1.4))!).toBeLessThan(0.5);
  });
});
