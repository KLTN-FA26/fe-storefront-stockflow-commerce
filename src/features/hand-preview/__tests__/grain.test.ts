import { describe, expect, it } from "vitest";

import { grainOn } from "../engine/grain";

describe("the camera's grain", () => {
  it("is the usual one on a middle grey, weaker on paper and hardly there on white", () => {
    expect(grainOn(0.5)).toBeCloseTo(1, 1);
    expect(grainOn(0.82)).toBeLessThan(0.8);
    expect(grainOn(0.82)).toBeGreaterThan(0.6);
    expect(grainOn(1)).toBeLessThan(0.1);
  });

  it("is strongest in the dark, but not in black, where the camera shows none", () => {
    expect(grainOn(0.2)).toBeGreaterThan(grainOn(0.5));
    expect(grainOn(0)).toBe(0);
  });
});
