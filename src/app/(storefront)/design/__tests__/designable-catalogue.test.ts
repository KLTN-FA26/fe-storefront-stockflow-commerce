import { describe, expect, it } from "vitest";

import { catalogListInputSchema } from "@/features/catalog/schemas";

import { designableSearchText, toDesignable } from "../designable-catalogue";

describe("designableSearchText", () => {
  it("sends what the catalogue takes: trimmed, at most 100 code points", () => {
    expect(designableSearchText("  ly giấy  ")).toBe("ly giấy");
    expect(designableSearchText("   ")).toBe("");
    expect(designableSearchText("a".repeat(101))).toBe("a".repeat(100));
    // Counted in code points, as the BE counts: an astral character is never split in half.
    expect(designableSearchText("𝒜".repeat(101))).toBe("𝒜".repeat(100));
  });

  it("never sends a text the catalogue's own input rule refuses", () => {
    const q = designableSearchText("𝒜".repeat(150));
    expect(catalogListInputSchema.safeParse({ q, page: 0, size: 12 }).success).toBe(true);
  });
});

describe("toDesignable", () => {
  const sizesOf = (variants: { sku: string; name?: string }[]) =>
    toDesignable({
      productId: "3f0d6f0e-53a0-4a50-9a0e-6f7e4b8f2a11",
      productName: "Ly giấy",
      variants: variants.map(({ sku, name = sku }) => ({
        variantId: sku,
        slug: sku.toLowerCase(),
        sku,
        name,
      })),
    }).variants.map(({ sku }) => sku);

  it("puts the sizes from the smallest to the largest, whatever order they come in", () => {
    expect(
      sizesOf([
        { sku: "LY-8", name: "Ly giấy - 8 oz" },
        { sku: "LY-22", name: "Ly giấy - 22 oz" },
        { sku: "LY-12", name: "Ly giấy - 12 oz" },
      ]),
    ).toEqual(["LY-8", "LY-12", "LY-22"]);
    expect(sizesOf([{ sku: "HOP-S" }, { sku: "HOP-L" }, { sku: "HOP-M" }])).toEqual([
      "HOP-S",
      "HOP-M",
      "HOP-L",
    ]);
  });

  it("keeps the order of variants whose size no word tells", () => {
    expect(sizesOf([{ sku: "TRANG" }, { sku: "KRAFT" }, { sku: "DEN" }])).toEqual([
      "TRANG",
      "KRAFT",
      "DEN",
    ]);
  });
});
