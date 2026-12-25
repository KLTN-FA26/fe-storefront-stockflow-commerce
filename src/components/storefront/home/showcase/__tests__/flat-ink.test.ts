import { describe, expect, it } from "vitest";

import { PRODUCT_LOOKS } from "../../data/product-looks";
import { largest, printAt } from "../flat-ink";

const look = (code: string) => PRODUCT_LOOKS[code]!;

describe("where the ink lies flat", () => {
  it("finds the largest place of the window's shape that is all ink", () => {
    // A field of ink six by four, with a hole in its left half.
    const inked = (column: number, row: number) =>
      column >= 2 && column < 8 && row >= 1 && row < 5 && !(column === 3 && row === 2);
    expect(largest(10, 6, 2, inked)).toEqual({ column: 6, row: 2, wide: 4 });
  });

  it("finds nothing where nothing is printed", () => {
    expect(largest(10, 6, 2, () => false)).toBeNull();
  });

  it("reads a cup's print a quarter of the way round at the wall's middle", () => {
    const cup = look("CUP_PAPER_WHITE");
    const at = printAt(cup, 540, 700);
    expect(at?.[0]).toBeCloseTo(0.25, 1);
    expect(at?.[1]).toBeGreaterThan(0);
  });

  it("does not read a cup where its wall turns away, nor beside a bag's face", () => {
    expect(printAt(look("CUP_PAPER_WHITE"), 230, 700)).toBeNull();
    expect(printAt(look("BAG_KRAFT_BROWN"), 5, 900)).toBeNull();
  });
});
