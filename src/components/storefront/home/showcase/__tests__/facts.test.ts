import { describe, expect, it } from "vitest";

import { MOCK_PRINT_FACTS } from "@/lib/api/mock-site-info";

import { parsePrintFacts, type PrintFacts, type PrintShape } from "../../data/print-facts";
import { shelfProducts, sizesOf } from "../facts";

const template = (variantName: string, widthMm: number) => ({
  name: variantName,
  variantName,
  printAreas: [{ code: "BODY", name: "Thân", widthMm, heightMm: 100, shape: "rect" as const }],
});
const facts = (
  code: string,
  name: string,
  templates: ReturnType<typeof template>[],
): PrintFacts => ({
  asOf: "2026-12-25T00:00:00Z",
  productTypes: [{ code, name, shape: "CUP" as PrintShape, templates }],
  methods: [
    {
      code: "OFFSET",
      name: "In offset",
      maxColours: 8,
      whiteInk: false,
      offers: [{ productTypeCode: code, layout: "FULL_WRAP" }],
    },
  ],
});
const sizes = (configuration: PrintFacts) => {
  const [product] = shelfProducts(configuration);
  return sizesOf(product!, product!.layouts[0]!);
};

describe("the size a product is shown in", () => {
  it("is the middle one of its own, whatever order the configuration has them in", () => {
    const cups = [
      template("Ly giấy 2 lớp in logo - 22 oz", 267),
      template("Ly giấy 2 lớp in logo - 8 oz", 233),
      template("Ly giấy 2 lớp in logo - 12 oz", 269),
      template("Ly giấy 2 lớp in logo - 16 oz", 265),
    ];
    expect(sizes(facts("CUP_PAPER_WHITE", "Ly giấy trắng", cups))).toEqual([
      "Vùng in 269 × 100 mm",
    ]);
  });

  it("is never that of other goods set up under the same type", () => {
    const bowl = template("Tô giấy kraft in logo - 750 ml", 442);
    expect(sizes(facts("CUP_KRAFT", "Ly giấy kraft", [bowl]))).toEqual([]);
    const cup = template("Ly giấy kraft 2 lớp in logo - 8 oz", 233);
    expect(sizes(facts("CUP_KRAFT", "Ly giấy kraft", [bowl, cup]))).toEqual([
      "Vùng in 233 × 100 mm",
    ]);
  });
});

describe("the cake box, which the configuration calls otherwise than the site", () => {
  const face = (code: string, widthMm: number) => ({ code, name: code, widthMm, heightMm: 80 });
  const box = {
    name: "Mẫu in hộp",
    variantName: "Hộp giấy đựng bánh in logo - cỡ M",
    printAreas: [face("FRONT", 200), face("BACK", 200), face("LEFT", 150), face("RIGHT", 150)],
  };
  const read = parsePrintFacts(
    {
      ...MOCK_PRINT_FACTS,
      productTypes: MOCK_PRINT_FACTS.productTypes.map((type) =>
        type.code === "BOX_KRAFT_WHITE" ? { ...type, templates: [box] } : type,
      ),
    },
    "2026-12-25T00:00:00Z",
  );
  const products = shelfProducts(read);

  it("stands beside the cups and the bags under the site's own code, with its own sizes", () => {
    expect(products).toHaveLength(7);
    const last = products.at(-1)!;
    expect(last).toMatchObject({ code: "BOX_WHITE", name: "Hộp giấy trắng" });
    expect(sizesOf(last, last.layouts[0]!)).toEqual(["Vùng in 200 × 80 mm", "Vùng in 150 × 80 mm"]);
  });

  it("is not shown printed on one side: that is its lid, which its photograph does not show", () => {
    expect(products.at(-1)!.layouts.map(({ layout }) => layout)).toEqual(["FULL_WRAP"]);
  });
});
