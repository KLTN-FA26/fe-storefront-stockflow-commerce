import { describe, expect, it } from "vitest";

import { groundHorizon, shortest, SPOTS, standing } from "../../shelf-layout";
import { PRODUCT_LOOKS } from "../product-looks";

const heights = Object.values(PRODUCT_LOOKS).map((look) => look.tall);
const windows = [
  [1465, 676],
  [1838, 716],
  [1425, 836],
  [1905, 1016],
] as const;

describe("the products' ground", () => {
  it("stands every product on one floor, at sizes that agree with where it stands", () => {
    for (const [width, height] of windows) {
      const view = { width, height, horizon: groundHorizon(width, height) };
      for (let at = 0; at < SPOTS.length; at += 0.25) {
        const all = heights.map((_, index) => standing(index, at, heights, view));
        const eye = (all[0]!.y - view.horizon) / all[0]!.scale;
        for (const each of all) {
          // Whatever its distance, the lens is the same height over the ground it stands on.
          expect((each.y - view.horizon) / each.scale).toBeCloseTo(eye, 6);
          expect(each.y).toBeLessThanOrEqual(height * 0.936);
        }
      }
    }
  });

  it("moves without a jump, whichever way round", () => {
    const view = { width: 1465, height: 676, horizon: groundHorizon(1465, 676) };
    for (let at = -7; at < 7; at += 0.01) {
      heights.forEach((_, index) => {
        const a = standing(index, at, heights, view);
        const b = standing(index, at + 0.01, heights, view);
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(12);
        expect(Math.abs(Math.log(a.scale / b.scale))).toBeLessThan(0.03);
      });
    }
    expect(shortest(0, 5, 6)).toBe(-1);
    expect(shortest(5, 0, 6)).toBe(1);
  });
});
