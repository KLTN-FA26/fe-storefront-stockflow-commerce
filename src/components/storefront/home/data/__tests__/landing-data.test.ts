import { describe, expect, it } from "vitest";

import { LANDING_ASSETS } from "../landing-assets";
import { LANDING_FACTS, LANDING_LINKS, TERMS_LEDGER } from "../landing-facts";
import {
  formatRange,
  MARKET_PRICES,
  MARKET_QUANTITIES,
  marketSources,
  shownMarketRows,
  shownRange,
} from "../market-prices";
import { hasEvery, loadPrintTerms, PRINT_METHODS, printMethodRows } from "../print-facts";

describe("landing facts", () => {
  it("carries every figure the page states", () => {
    expect(LANDING_FACTS).toMatchObject({
      quoteValidDays: 14,
      contractSigningDays: 7,
      otpMinutes: 10,
      freeSampleRounds: 2,
      quantityTolerancePercent: 5,
      printWarrantyMonths: 6,
      defectReportDays: 7,
      defectPhotosMax: 10,
      imageMinDpi: 300,
      firstReplyMinutes: 15,
    });
  });

  it("links every ledger row to a public page", () => {
    const pages = new Set<string>(Object.values(LANDING_LINKS));
    expect(TERMS_LEDGER).toHaveLength(8);
    for (const row of TERMS_LEDGER) expect(pages.has(row.href)).toBe(true);
  });
});

describe("print facts", () => {
  it("knows no minimum quantity and no print days until the endpoint exists, and hides both columns", async () => {
    const terms = await loadPrintTerms();
    expect(terms).toBeNull();
    const rows = printMethodRows(terms);
    expect(rows.map((row) => row.code)).toEqual(PRINT_METHODS.map((method) => method.code));
    expect(hasEvery(rows, "minQuantity")).toBe(false);
    expect(hasEvery(rows, "leadTimeDays")).toBe(false);
  });

  it("shows a column only when every method has its figure", () => {
    const all = printMethodRows({
      asOf: "2026-12-22",
      methods: PRINT_METHODS.map((method) => ({
        code: method.code,
        minQuantity: 1000,
        leadTimeDays: 5,
      })),
    });
    expect(hasEvery(all, "minQuantity")).toBe(true);
    expect(hasEvery(all, "leadTimeDays")).toBe(true);

    const partial = printMethodRows({
      asOf: "2026-12-22",
      methods: [{ code: "SCREEN", minQuantity: 1000 }],
    });
    expect(partial[0]?.minQuantity).toBe(1000);
    expect(hasEvery(partial, "minQuantity")).toBe(false);
    expect(hasEvery(partial, "leadTimeDays")).toBe(false);
  });
});

describe("market reference prices", () => {
  it("backs every shown cell with at least two different pages and a sane range", () => {
    const rows = shownMarketRows();
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      for (const quantity of MARKET_QUANTITIES) {
        const cell = shownRange(row, quantity);
        if (!cell) continue;
        expect(new Set(cell.sources).size).toBeGreaterThanOrEqual(2);
        expect(cell.low).toBeLessThanOrEqual(cell.high);
        for (const source of cell.sources) expect(source).toMatch(/^https:\/\//);
      }
    }
  });

  it("drops a cell with one source and a row with no cell left", () => {
    const lonely = {
      product: "Thử",
      ranges: {
        1000: { low: 1, high: 2, sources: ["https://a.example/"] },
        5000: null,
        10000: null,
      },
    };
    expect(shownRange(lonely, 1000)).toBeNull();
    expect(shownMarketRows([lonely])).toEqual([]);
    expect(marketSources([lonely])).toEqual([]);
  });

  it("lists each source page once and formats a range the Vietnamese way", () => {
    const sources = marketSources();
    expect(new Set(sources).size).toBe(sources.length);
    expect(formatRange(MARKET_PRICES[0]!.ranges[1000]!)).toBe("730 – 1.400");
  });
});

describe("landing assets", () => {
  it("serves every slot from /landing under the script's asset id", () => {
    for (const [id, asset] of Object.entries(LANDING_ASSETS)) {
      expect(asset.src.startsWith(`/landing/${id}.`)).toBe(true);
      expect(asset.width).toBeGreaterThan(0);
      expect(asset.height).toBeGreaterThan(0);
    }
  });
});
