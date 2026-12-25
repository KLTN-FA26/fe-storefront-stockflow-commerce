import { describe, expect, it } from "vitest";

import { formatRange, MARKET_PRICES, type MarketPriceRow, rangeOf, rowsOf } from "../market-prices";
import { SEEDED_PRODUCT_TYPES } from "../product-looks";
import { QUANTITIES } from "../quantities";

const saidOf = (row: MarketPriceRow) =>
  QUANTITIES.map((quantity) => {
    const range = rangeOf(row, quantity);
    return range && formatRange(range);
  });

describe("what other printers publish", () => {
  it("is the range of the pages as the survey has them", () => {
    expect(MARKET_PRICES.map((row) => [`${row.product} ${row.size}`, ...saidOf(row)])).toEqual([
      ["Ly giấy 12oz", "1.100 – 1.400", "900 – 1.100", "800 – 1.000"],
      ["Ly giấy 16oz", "1.100 – 1.530", "900 – 1.130", "800 – 1.110"],
      ["Ly nhựa PET 360 ml", "700 – 1.200", "670 – 1.200", null],
      ["Ly nhựa PET 500 ml", "780 – 1.350", "750 – 1.350", null],
      ["Ly nhựa PP 360 ml", "680 – 1.200", "510 – 1.200", "480 – 950"],
      ["Ly nhựa PP 500 ml", "720 – 1.350", "533 – 1.350", "503 – 1.100"],
      ["Túi kraft nâu 20 × 30 × 10 cm", "3.900 – 5.500", null, null],
    ]);
  });

  it("never rises with the quantity, neither a page's nor the range", () => {
    for (const row of MARKET_PRICES) {
      const each = [
        ...row.pages.map(({ asks }) => asks.flatMap((asked) => (asked === null ? [] : [asked]))),
        QUANTITIES.flatMap((quantity) => {
          const range = rangeOf(row, quantity);
          return range ? [[range.low, range.high] as const] : [];
        }),
      ];
      for (const prices of each)
        for (const end of [0, 1] as const) {
          const run = prices.map((price) => (typeof price === "number" ? price : price[end]!));
          expect(run, `${row.product} ${row.size}`).toEqual([...run].sort((a, b) => b - a));
        }
    }
  });

  it("stands on two printers or more, each named once, and on all of them at every quantity", () => {
    for (const row of MARKET_PRICES) {
      const hosts = row.pages.map(({ url }) => new URL(url).host);
      expect(new Set(hosts).size).toBe(hosts.length);
      expect(hosts.length).toBeGreaterThanOrEqual(2);
      expect(rangeOf(row, QUANTITIES[0]), row.product).not.toBeNull();
    }
    const [pet] = rowsOf("CUP_PET");
    // One of the two has no price for 10.000 pieces: the other's alone is no market.
    expect(pet!.pages.map(({ asks }) => asks[2])).toEqual([[800, 950], null]);
    expect(rangeOf(pet!, 10000)).toBeNull();
    expect(rangeOf({ ...pet!, pages: pet!.pages.slice(0, 1) }, 1000)).toBeNull();
  });

  it("speaks of the products on the shelf, and has nothing on two of them", () => {
    const codes = SEEDED_PRODUCT_TYPES.map(({ code }) => code);
    for (const { code } of MARKET_PRICES) expect(codes).toContain(code);
    expect(codes.filter((code) => rowsOf(code).length === 0)).toEqual([
      "CUP_KRAFT",
      "BAG_KRAFT_WHITE",
    ]);
  });
});
