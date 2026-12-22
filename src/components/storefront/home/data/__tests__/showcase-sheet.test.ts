import { describe, expect, it } from "vitest";

import { areasOf, boxOf, edgeAt, placeOn, placeUnder, sheetOf, sideOf } from "../../showcase-sheet";
import type { PrintLayout } from "../print-facts";
import { PRODUCT_LOOKS } from "../product-looks";

const looks = Object.entries(PRODUCT_LOOKS).map(([code, look]) => ({ code, look, side: 0.3 }));
const LAYOUTS: PrintLayout[] = ["ONE_SIDE", "TWO_SIDES", "FULL_WRAP"];

describe("the sheet laid flat", () => {
  it.each(looks)("keeps every area of $code on the sheet", (stock) => {
    for (const layout of LAYOUTS) {
      const sheet = sheetOf(stock, layout, 460);
      const areas = areasOf(sheet);
      expect(areas).toHaveLength(layout === "TWO_SIDES" ? 2 : 1);
      expect(sheet.top).toBeGreaterThan(0);
      expect(sheet.foot).toBeLessThan(1);
      for (const area of areas)
        for (const v of [sheet.top, sheet.foot]) {
          const [from, to] = edgeAt(sheet, area, v);
          expect(from).toBeGreaterThan(0);
          expect(to).toBeLessThanOrEqual(1);
        }
    }
  });

  it("is as wide as asked for, and shaped as the thing is, whatever the layout", () => {
    for (const stock of looks) {
      const boxes = LAYOUTS.map((layout) => boxOf(sheetOf(stock, layout, 300)));
      for (const box of boxes) expect(box).toEqual(boxes[0]);
      const twice = boxOf(sheetOf(stock, "ONE_SIDE", 600));
      expect(twice.half).toBeCloseTo(2 * boxes[0]!.half, 6);
      expect(twice.foot).toBeCloseTo(2 * boxes[0]!.foot, 6);
    }
  });

  it("finds the place under a point where it put it", () => {
    for (const stock of looks) {
      const sheet = sheetOf(stock, "FULL_WRAP", 460);
      for (const [u, v] of [
        [0.02, 0.1],
        [0.5, 0.5],
        [0.93, 0.95],
      ] as const) {
        const back = placeUnder(sheet, ...placeOn(sheet, u, v));
        expect(back.u).toBeCloseTo(u, 6);
        expect(back.v).toBeCloseTo(v, 6);
      }
    }
  });

  it("frames a cup's print in one width from top to foot", () => {
    const sheet = sheetOf(looks[0]!, "TWO_SIDES", 460);
    const wide = (v: number) => {
      const [from, to] = edgeAt(sheet, areasOf(sheet)[0]!, v);
      const [a, b] = [placeOn(sheet, from, v), placeOn(sheet, to, v)];
      return Math.hypot(a[0] - b[0], a[1] - b[1]);
    };
    expect(wide(sheet.top) / wide(sheet.foot)).toBeCloseTo(1, 1);
  });

  it("takes a bag's side from its template, where there is one", () => {
    const area = (code: string, widthMm: number) => ({ code, widthMm, heightMm: 250 }) as never;
    expect(sideOf([area("FRONT", 200), area("RIGHT", 90)])).toBeCloseTo(0.45);
    expect(sideOf([])).toBe(0.3);
  });
});
