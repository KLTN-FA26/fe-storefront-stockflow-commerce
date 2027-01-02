import { describe, expect, it } from "vitest";

import { FACTS } from "@/content/facts";

import { LANDING_ASSETS } from "../landing-assets";
import { LANDING_LINKS, TERMS_LEDGER } from "../landing-facts";
import { layoutsOf, parsePrintFacts } from "../print-facts";
import { flatPieces } from "../product-looks";

describe("landing facts", () => {
  it("says the contract's figures as the public pages do", () => {
    expect(TERMS_LEDGER.map(({ figure, unit }) => `${figure} ${unit}`.trim())).toEqual([
      "0 đồng",
      `±${FACTS.tolerancePercent}%`,
      `${FACTS.returnWindowDays} ngày`,
      `${FACTS.warrantyMonths} tháng`,
    ]);
  });

  it("links every ledger row to a public page", () => {
    const pages = new Set<string>(Object.values(LANDING_LINKS));
    expect(TERMS_LEDGER).toHaveLength(4);
    for (const row of TERMS_LEDGER) expect(pages.has(row.href.split("#")[0]!)).toBe(true);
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
          { code: "X", name: "?", shape: "TUBE" },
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
