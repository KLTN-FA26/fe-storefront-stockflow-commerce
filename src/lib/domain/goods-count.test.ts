import { describe, expect, it } from "vitest";

import { cartonsText, goodsOfDeal, goodsSummary } from "./goods-count";

describe("how much of a line", () => {
  it("is said in cartons with the pieces they hold, as the contract words it (SF-UX-31)", () => {
    expect(cartonsText(40, 20_000)).toBe("40 thùng (20.000 cái)");
  });

  it("is said in pieces alone when nobody counted cartons, which is not none of them", () => {
    expect(cartonsText(null, 20_000)).toBe("20.000 cái");
    expect(cartonsText(undefined, 20_000)).toBe("20.000 cái");
    expect(cartonsText(0, 0)).toBe("0 thùng (0 cái)");
  });
});

describe("how much of all the lines", () => {
  it("adds up their cartons", () => {
    expect(
      goodsSummary([
        { cartons: 30, pieces: 30_000 },
        { cartons: 1_200, pieces: 5_000 },
      ]),
    ).toBe("2 mặt hàng · 1.230 thùng");
  });

  // Cartons of one line and pieces of another make no sum.
  it("counts every line in pieces as soon as one of them has no cartons", () => {
    expect(goodsSummary([{ cartons: 30, pieces: 30_000 }, { pieces: 500 }])).toBe(
      "2 mặt hàng · 30.500 cái",
    );
  });
});

describe("what a list calls a deal", () => {
  it("names the first of its goods, and how many more there are", () => {
    expect(goodsOfDeal("Ly giấy 12oz", 3)).toBe("Ly giấy 12oz và 2 mặt hàng khác");
    expect(goodsOfDeal("Ly giấy 12oz", 1)).toBe("Ly giấy 12oz");
    expect(goodsOfDeal("Ly giấy 12oz", null)).toBe("Ly giấy 12oz");
  });

  it("falls back to their number when the BE names none, and to nothing when it says neither", () => {
    expect(goodsOfDeal(null, 3)).toBe("3 mặt hàng");
    expect(goodsOfDeal("  ", 3)).toBe("3 mặt hàng");
    expect(goodsOfDeal(null, null)).toBeNull();
  });
});
