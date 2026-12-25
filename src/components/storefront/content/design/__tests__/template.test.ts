import { describe, expect, it } from "vitest";

import { LIGHTS } from "../lights";
import {
  BOARD,
  onBoard,
  placeFrom,
  placeOf,
  pointOf,
  PRINT,
  type Rule,
  ruleAt,
  SAFE,
} from "../template";

const RULES: readonly Rule[] = ["OUTSIDE_PRINT_AREA", "CROSSES_SAFE_AREA", "ON_SEAM"];

describe.each(Object.entries(LIGHTS))("the %s on the template", (_, { outline, places }) => {
  it("breaks no rule where it is printed, on either front", () => {
    for (const place of places) expect(ruleAt(place, outline)).toBeNull();
  });

  it.each(RULES)("breaks %s where the button of that rule puts it", (rule) => {
    expect(ruleAt(placeOf(rule, places[0], outline), outline)).toBe(rule);
  });

  it("breaks the same rule on the right as on the left", () => {
    for (const rule of RULES) {
      const { angle, radius } = placeOf(rule, places[0], outline);
      const mirrored = outline.map(([across, up]) => [-across, up] as const);
      expect(ruleAt({ angle: -angle, radius }, mirrored)).toBe(rule);
    }
  });
});

describe("a thing as small as a point", () => {
  const point = [[0, 0]] as const;
  const middle = (PRINT.outer + PRINT.inner) / 2;

  it("is judged by the edge it is nearest to, below as above", () => {
    const at = (radius: number) => ruleAt({ angle: 0, radius }, point);
    expect(at(middle)).toBeNull();
    for (const [edge, inwards] of [
      [PRINT.outer, -1],
      [PRINT.inner, 1],
    ] as const) {
      expect(at(edge - inwards)).toBe("OUTSIDE_PRINT_AREA");
      expect(at(edge + inwards * (SAFE - 1))).toBe("CROSSES_SAFE_AREA");
      expect(at(edge + inwards * (SAFE + 1))).toBeNull();
    }
  });

  it("never leaves the board", () => {
    expect(onBoard({ angle: -2, radius: 10 })).toEqual({
      angle: -(PRINT.half + BOARD.glue / BOARD.inner),
      radius: BOARD.inner,
    });
    expect(onBoard({ angle: 0.1, radius: middle })).toEqual({ angle: 0.1, radius: middle });
  });

  it("is at the place its point on the drawing says", () => {
    const { angle, radius } = placeFrom(...pointOf({ angle: 0.3, radius: middle }));
    expect(angle).toBeCloseTo(0.3);
    expect(radius).toBeCloseTo(middle);
  });
});
