import { describe, expect, it } from "vitest";

import { LANDING_ASSETS } from "../landing-assets";
import { LANDING_FACTS, LANDING_LINKS, TERMS_LEDGER } from "../landing-facts";
import {
  formatRange,
  MARKET_PRICES,
  MARKET_QUANTITIES,
  marketSources,
  scaleOf,
  shownMarketRows,
  shownRange,
} from "../market-prices";
import { hasEvery, layoutsOf, parsePrintFacts } from "../print-facts";
import { areaOnPicture, flatPieces, PRODUCT_LOOKS } from "../product-looks";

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
    expect(TERMS_LEDGER).toHaveLength(5);
    for (const row of TERMS_LEDGER) expect(pages.has(row.href)).toBe(true);
  });
});

describe("print facts", () => {
  const method = (code: string, extra: Record<string, unknown> = {}) => ({
    code,
    name: `In ${code}`,
    customerNote: null,
    maxColours: 3,
    whiteInk: true,
    offers: [],
    ...extra,
  });

  it("reads the endpoint's methods, bare or inside the API envelope", () => {
    const body = { productTypes: [], methods: [method("SCREEN", { minOrderQuantity: 5000 })] };
    const bare = parsePrintFacts(body, "2026-12-22T00:00:00Z");
    expect(bare?.methods).toEqual([
      {
        code: "SCREEN",
        name: "In SCREEN",
        maxColours: 3,
        whiteInk: true,
        minQuantity: 5000,
        leadTimeDays: undefined,
        offers: [],
      },
    ]);
    expect(parsePrintFacts({ data: body }, "2026-12-22T00:00:00Z")).toEqual(bare);
  });

  it("knows nothing when the answer carries no usable method", () => {
    expect(parsePrintFacts(null, "x")).toBeNull();
    expect(parsePrintFacts({ methods: [] }, "x")).toBeNull();
    expect(parsePrintFacts({ methods: [{ code: "SCREEN" }] }, "x")).toBeNull();
  });

  it("says in which layouts a product type is printed, by which methods, and the sizes the system stores", () => {
    const facts = parsePrintFacts(
      {
        productTypes: [
          {
            code: "CUP_PET",
            name: "Ly nhựa PET",
            shape: "CUP",
            templates: [
              {
                name: "Mẫu in thân ly",
                printAreas: [
                  {
                    code: "BODY",
                    name: "Thân ly",
                    widthMm: 269.39,
                    heightMm: 117.43,
                    shape: "annular-sector",
                  },
                  { code: "LID", name: "Nắp", widthMm: 0, heightMm: 10 },
                ],
              },
              { name: "Mẫu chưa có vùng in", printAreas: [] },
            ],
          },
          { code: "X", name: "?", shape: "BOX" },
        ],
        methods: [
          method("SCREEN", {
            offers: [{ productTypeCode: "CUP_PET", layout: "ONE_SIDE", frameWidthMm: 60 }],
          }),
          method("DRY_OFFSET", {
            offers: [
              { productTypeCode: "CUP_PET", layout: "FULL_WRAP" },
              { productTypeCode: "CUP_PET", layout: "ONE_SIDE" },
              { productTypeCode: "CUP_PET", layout: "DIAGONAL" },
            ],
          }),
        ],
      },
      "x",
    );
    expect(facts?.productTypes).toEqual([
      {
        code: "CUP_PET",
        name: "Ly nhựa PET",
        shape: "CUP",
        templates: [
          {
            name: "Mẫu in thân ly",
            variantName: undefined,
            printAreas: [
              {
                code: "BODY",
                name: "Thân ly",
                widthMm: 269.39,
                heightMm: 117.43,
                shape: "annular-sector",
              },
            ],
          },
        ],
      },
    ]);
    expect(facts ? layoutsOf(facts, "CUP_PET") : []).toEqual([
      {
        layout: "ONE_SIDE",
        methods: [
          { name: "In SCREEN", frameWidthMm: 60, frameHeightMm: undefined },
          { name: "In DRY_OFFSET", frameWidthMm: undefined, frameHeightMm: undefined },
        ],
      },
      {
        layout: "FULL_WRAP",
        methods: [{ name: "In DRY_OFFSET", frameWidthMm: undefined, frameHeightMm: undefined }],
      },
    ]);
  });

  it("gives a flat piece the stored area's shape and size, and no size to a schematic one", () => {
    const body = {
      code: "BODY",
      name: "Thân ly",
      widthMm: 269.39,
      heightMm: 117.43,
      shape: "annular-sector",
    } as const;
    const [wrap] = flatPieces("CUP", "FULL_WRAP", [body]);
    expect(wrap?.area).toBe(body);
    expect(wrap ? wrap.box.width / wrap.box.height : 0).toBeCloseTo(269.39 / 117.43, 1);
    expect(flatPieces("CUP", "FULL_WRAP", [])[0]?.area).toBeUndefined();
    expect(flatPieces("BAG", "TWO_SIDES", []).map((piece) => piece.area)).toEqual([
      undefined,
      undefined,
    ]);
    for (const [code, look] of Object.entries(PRODUCT_LOOKS))
      for (const layout of ["ONE_SIDE", "TWO_SIDES", "FULL_WRAP"] as const)
        expect(areaOnPicture(look, layout), code).toMatch(/^M[\d.]+ [\d.]+/);
  });

  it("shows a column only when every method has its figure", () => {
    const all = parsePrintFacts(
      {
        methods: [
          method("SCREEN", { minOrderQuantity: 1000, leadTimeDays: 5 }),
          method("FLEXO", { minOrderQuantity: 2000, leadTimeDays: 7 }),
        ],
      },
      "x",
    );
    expect(hasEvery(all?.methods ?? [], "minQuantity")).toBe(true);
    expect(hasEvery(all?.methods ?? [], "leadTimeDays")).toBe(true);

    const partial = parsePrintFacts(
      { methods: [method("SCREEN", { minOrderQuantity: 1000 }), method("FLEXO")] },
      "x",
    );
    expect(hasEvery(partial?.methods ?? [], "minQuantity")).toBe(false);
    expect(hasEvery(partial?.methods ?? [], "leadTimeDays")).toBe(false);
    expect(hasEvery([], "minQuantity")).toBe(false);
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
      code: "CUP_PET",
      size: "360 ml",
      ranges: {
        1000: { low: 1, high: 2, sources: ["https://a.example/"] },
        5000: null,
        10000: null,
      },
    } as const;
    expect(shownRange(lonely, 1000)).toBeNull();
    expect(shownMarketRows([lonely])).toEqual([]);
    expect(marketSources([lonely])).toEqual([]);
  });

  it("measures from zero to just past the highest price, in round steps", () => {
    const cups = shownMarketRows().filter((row) => row.code.startsWith("CUP"));
    const scale = scaleOf(cups);
    const highest = Math.max(
      ...cups.flatMap((row) => MARKET_QUANTITIES.map((each) => shownRange(row, each)?.high ?? 0)),
    );
    expect(scale.end).toBeGreaterThanOrEqual(highest);
    expect(scale.end - highest).toBeLessThan(100);
    expect(scale.marks.slice(0, 2)).toEqual([0, 500]);
    expect(scale.marks.at(-1)).toBeLessThanOrEqual(scale.end);
    expect(scaleOf([])).toEqual({ end: 0, marks: [0] });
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
      // Plates and cut-outs have folders of their own, named after the id in lower case.
      const folder = /^P\d+$/.test(id)
        ? "plates/"
        : /^[CT]\d$/.test(id)
          ? "cut/"
          : /^S\d+$/.test(id)
            ? "real/"
            : "";
      const stem = folder ? `/landing/${folder}${id.toLowerCase()}-` : `/landing/${id}.`;
      expect(asset.src.startsWith(stem)).toBe(true);
      expect(asset.width).toBeGreaterThan(0);
      expect(asset.height).toBeGreaterThan(0);
    }
  });
});
