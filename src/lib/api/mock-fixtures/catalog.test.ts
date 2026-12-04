import { describe, expect, it } from "vitest";

import {
  availabilityOf,
  createMockCatalog,
  seedMockCatalog,
  variantSlugOf,
  type MockResult,
} from "./catalog";
import { MOCK_PRINT_CONFIGS } from "./design-print-configs";

const catalog = () => createMockCatalog(seedMockCatalog());
const dataOf = (result: MockResult) => (result.data as { data: unknown }).data;
interface Card {
  slug: string;
  title: string;
}
interface Page {
  items: Card[];
  page: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}
const pageOf = (result: MockResult) => dataOf(result) as Page;

describe("mock catalogue mirrors the BE catalogue rules (by variant, kltn-docs 13 chốt lại 2026-12-02)", () => {
  it("pages zero-based and lists more than one page of 12", () => {
    const first = pageOf(catalog().variantList({ page: 0, size: 12 }));
    expect(first).toMatchObject({ page: 0, hasNext: true, hasPrevious: false, totalPages: 2 });
    expect(first.items).toHaveLength(12);
    const second = pageOf(catalog().variantList({ page: "1", size: "12" }));
    expect(second).toMatchObject({ hasNext: false, hasPrevious: true });
    expect(second.items.length).toBeGreaterThan(0);
  });

  it("answers 400 UNSUPPORTED_PARAMETER for a bad page, size or sort (price included)", () => {
    expect(catalog().variantList({ page: -1 }).status).toBe(400);
    expect(catalog().variantList({ size: 0 }).status).toBe(400);
    expect(catalog().variantList({ size: 201 }).status).toBe(400);
    expect(catalog().variantList({ sort: "price" })).toMatchObject({
      status: 400,
      data: { errorCode: "UNSUPPORTED_PARAMETER" },
    });
  });

  it("answers 400 VALIDATION_FAILED for search text over 100 characters", () => {
    expect(catalog().variantList({ q: "x".repeat(101) })).toMatchObject({
      status: 400,
      data: { errorCode: "VALIDATION_FAILED" },
    });
  });

  it("searches titles and SKUs ignoring case and diacritics", () => {
    expect(pageOf(catalog().variantList({ q: "LY GIAY" })).items.map((c) => c.slug)).toContain(
      "cup-paper-8oz-wht",
    );
    expect(pageOf(catalog().variantList({ q: "hoodie-ess" })).items.map((c) => c.slug)).toEqual([
      "hoodie-ess-blk-l",
    ]);
    expect(pageOf(catalog().variantList({ q: "zzzz-nothing" })).totalElements).toBe(0);
  });

  it("sorts by title when asked", () => {
    const titles = pageOf(catalog().variantList({ sort: "title", size: 200 })).items.map(
      (c) => c.title,
    );
    expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b, "vi")));
  });

  it("omits what the BE omits: no seoTitle on a card, no null anywhere", () => {
    const card = pageOf(catalog().variantList({ size: 1 })).items[0]!;
    expect(card).not.toHaveProperty("seoTitle");
    expect(JSON.stringify(catalog().variantDetail("cup-paper-8oz-wht").data)).not.toContain("null");
  });

  it("a variant's page has no stock (13 BR-11); /availability (own SKUs) adds LOW_STOCK (≤ 5 units)", () => {
    expect(JSON.stringify(catalog().variantDetail("cup-paper-8oz-wht").data)).not.toContain(
      "availability",
    );
    expect(dataOf(catalog().availability(["CUP-PAPER-8OZ-WHT", "CUP-PAPER-8OZ-KRAFT"]))).toEqual([
      { sku: "CUP-PAPER-8OZ-WHT", availability: "IN_STOCK" },
      { sku: "CUP-PAPER-8OZ-KRAFT", availability: "LOW_STOCK" },
    ]);
    expect(availabilityOf(0)).toBe("OUT_OF_STOCK");
    expect(availabilityOf(5)).toBe("LOW_STOCK");
    expect(availabilityOf(6)).toBe("IN_STOCK");
  });

  it("answers an unknown SKU as OUT_OF_STOCK, upper-cases and de-duplicates, keeps the order asked", () => {
    expect(dataOf(catalog().availability(["nope-1", "CUP-PET-500ML", "NOPE-1"]))).toEqual([
      { sku: "NOPE-1", availability: "OUT_OF_STOCK" },
      { sku: "CUP-PET-500ML", availability: "OUT_OF_STOCK" },
    ]);
  });

  it("refuses no SKU, a malformed one, and more than 50", () => {
    expect(catalog().availability(undefined).status).toBe(400);
    expect(catalog().availability(["bad sku"]).status).toBe(400);
    expect(catalog().availability(Array.from({ length: 51 }, (_, i) => `S${i}`)).status).toBe(400);
    expect(catalog().prices([]).status).toBe(400);
  });

  it("prices with tiers and the MOQ, and leaves out a SKU with no price (it cannot be ordered either)", () => {
    const prices = dataOf(
      catalog().prices(["CUP-PAPER-8OZ-WHT", "CUP-CUSTOM-LOGO", "NOPE"]),
    ) as Array<{
      sku: string;
      moq: number;
      tiers: unknown[];
    }>;
    expect(prices.map((p) => p.sku)).toEqual(["CUP-PAPER-8OZ-WHT"]);
    expect(prices[0]).toMatchObject({ moq: 1000, source: "CUSTOMER" });
    expect(prices[0]?.tiers).toHaveLength(2);
  });

  it("gives an unknown slug 404 NOT_FOUND on the page and the gallery, and no alternatives (Q8)", () => {
    expect(catalog().variantDetail("nope")).toMatchObject({
      status: 404,
      data: { errorCode: "NOT_FOUND" },
    });
    expect(catalog().variantGallery("nope").status).toBe(404);
    expect(dataOf(catalog().alternatives("nope"))).toEqual([]);
  });

  it("prices checkout on the SKU's total quantity and holds stock all or nothing", () => {
    const c = catalog();
    expect(c.checkoutPrice("CUP-PAPER-8OZ-WHT", 999)).toEqual({ error: "BELOW_MOQ" });
    expect(c.checkoutPrice("CUP-PAPER-8OZ-WHT", 1000)).toEqual({ price: 780 });
    expect(c.checkoutPrice("CUP-PAPER-8OZ-WHT", 5000)).toEqual({ price: 720 });
    expect(c.checkoutPrice("CUP-CUSTOM-LOGO", 10)).toEqual({ error: "NO_PRICE" });
    expect(c.checkoutPrice("NOPE", 1)).toEqual({ error: "NOT_PURCHASABLE" });
    expect(c.reserve("CUP-PAPER-8OZ-KRAFT", 4)).toBe(false);
    expect(c.stockOf("CUP-PAPER-8OZ-KRAFT")).toBe(3);
    expect(c.reserve("CUP-PAPER-8OZ-KRAFT", 3)).toBe(true);
    expect(c.stockOf("CUP-PAPER-8OZ-KRAFT")).toBe(0);
  });
});

describe("mock catalogue tells customizable products from standard ones", () => {
  it("sends `kind` on a variant's page", () => {
    expect(dataOf(catalog().variantDetail("bag-kraft-m"))).toMatchObject({ kind: "CUSTOMIZABLE" });
    expect(dataOf(catalog().variantDetail("lid-90mm-blk"))).toMatchObject({ kind: "STANDARD" });
  });

  it("is CUSTOMIZABLE exactly where a variant of the product has a print configuration", () => {
    const c = catalog();
    for (const product of seedMockCatalog()) {
      const hasConfig = product.variants.some((v) => v.sku in MOCK_PRINT_CONFIGS);
      for (const variant of product.variants) {
        expect(dataOf(c.variantDetail(variantSlugOf(variant.sku))), variant.sku).toMatchObject({
          kind: hasConfig ? "CUSTOMIZABLE" : "STANDARD",
        });
      }
    }
  });
});
