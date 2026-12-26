import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { environmentYaw } from "../viewer3d/staging";

/** The difference of two angles, wrapped into (-PI, PI]; +PI and -PI are the same direction. */
const angleGap = (a: number, b: number) => {
  const gap = (((a - b) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI);
  return Math.abs(gap - Math.PI);
};

describe("environmentYaw", () => {
  const target = new Vector3(0, 5, 0);
  const at = (x: number, z: number) => new Vector3(x, 12, z).add(target);

  it.each([
    ["front (+Z)", 0, 10, 0],
    ["right (+X)", 10, 0, Math.PI / 2],
    ["back (-Z)", 0, -10, Math.PI],
    ["left (-X)", -10, 0, -Math.PI / 2],
  ])("is the camera's azimuth around +Y at the %s", (_name, x, z, expected) => {
    expect(angleGap(environmentYaw(at(x, z), target), expected)).toBeLessThan(1e-9);
  });

  it("ignores the camera's height", () => {
    const low = new Vector3(3, 0, 4);
    const high = new Vector3(3, 50, 4);
    expect(environmentYaw(low, new Vector3())).toBeCloseTo(environmentYaw(high, new Vector3()));
  });
});
