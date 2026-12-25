import { describe, expect, it } from "vitest";

import { shelfProducts, sizesOf } from "../facts";

import type { PrintFacts, PrintShape } from "../../data/print-facts";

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
