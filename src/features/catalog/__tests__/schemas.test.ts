import { describe, expect, it } from "vitest";

import {
  availabilitySchema,
  skuAvailabilitiesDtoSchema,
  skuListInputSchema,
} from "@/lib/catalog/schemas";

import {
  normalizeSearchText,
  suggestionQueryOf,
  catalogGalleryDtoSchema,
  catalogListInputSchema,
  catalogVariantCardPageDtoSchema,
  catalogVariantDetailDtoSchema,
  searchSuggestionsDtoSchema,
  suggestionInputSchema,
} from "../schemas";
import { beCard, beGallery, bePage, beVariant } from "./fixtures";

describe("catalogue schemas follow the BE DTOs (by variant, kltn-docs 13 chốt lại 2026-12-02)", () => {
  it("parses a page of variant cards: seoTitle and image omitted (NON_NULL)", () => {
    const page = catalogVariantCardPageDtoSchema.parse(bePage());
    expect(page.items[0]).toEqual(beCard);
    expect(page.items[0]?.primaryImageUrl).toBeUndefined();
    expect(page).toMatchObject({ page: 0, totalElements: 1, hasNext: false });
  });

  it("refuses a card with no SKU, and an empty image URL", () => {
    const { sku: _sku, ...noSku } = beCard;
    expect(catalogVariantCardPageDtoSchema.safeParse(bePage({ items: [noSku] })).success).toBe(
      false,
    );
    expect(
      catalogVariantCardPageDtoSchema.safeParse(
        bePage({ items: [{ ...beCard, primaryImageUrl: "" }] }),
      ).success,
    ).toBe(false);
  });

  it("requires the PageResponse paging flags", () => {
    const { hasNext: _omit, ...withoutHasNext } = bePage();
    expect(catalogVariantCardPageDtoSchema.safeParse(withoutHasNext).success).toBe(false);
  });

  it("parses a variant's page whose description, SEO and product facts are absent", () => {
    const { descriptionHtml: _d, galleryUrl: _g, ...minimal } = beVariant;
    const parsed = catalogVariantDetailDtoSchema.parse(minimal);
    expect(parsed.descriptionHtml).toBeUndefined();
    expect(parsed.brand ?? parsed.attributes).toBeFalsy();
    expect(parsed.siblings).toHaveLength(2);
  });

  it("reads brand, attributes and the siblings' options; an older BE's category is dropped", () => {
    const parsed = catalogVariantDetailDtoSchema.parse({
      ...beVariant,
      brand: { id: "7c1f0a00-0000-4000-8000-000000000901", name: "StockFlow Pack", slug: "sfp" },
      category: { id: "7c1f0a00-0000-4000-8000-000000000902", name: "Ly giấy" },
      attributes: [
        { code: "MATERIAL", name: "Chất liệu", dataType: "SELECT", values: ["Giấy"] },
        { code: "VOL", name: "Dung tích", dataType: "NUMBER", number: 240, unit: "ml" },
      ],
      siblings: [
        {
          ...beVariant.siblings[0],
          name: "Ly 8oz trắng",
          options: [{ axisCode: "COLOR", axisName: "Màu", valueCode: "WHITE", label: "Trắng" }],
        },
      ],
    });
    expect(parsed.brand?.name).toBe("StockFlow Pack");
    expect(parsed).not.toHaveProperty("category");
    expect(parsed.attributes?.[1]).toMatchObject({ number: 240, unit: "ml" });
    expect(parsed.siblings[0]?.options?.[0]?.label).toBe("Trắng");
  });

  it("reads `kind`, and a kind it does not know as no kind, never failing the page", () => {
    expect(catalogVariantDetailDtoSchema.parse({ ...beVariant, kind: "CUSTOMIZABLE" }).kind).toBe(
      "CUSTOMIZABLE",
    );
    expect(
      catalogVariantDetailDtoSchema.parse({ ...beVariant, kind: "BUNDLE" }).kind,
    ).toBeUndefined();
    expect(catalogVariantDetailDtoSchema.parse({ ...beVariant, kind: null }).kind).toBeUndefined();
  });

  it("parses a gallery whose alt text and variant id are absent", () => {
    const parsed = catalogGalleryDtoSchema.parse(beGallery);
    expect(parsed.images[0]?.altText).toBeUndefined();
    expect(parsed.images[0]?.variantId).toBeUndefined();
  });

  it("parses availability the FE does not know yet as UNKNOWN instead of failing the page", () => {
    expect(availabilitySchema.parse("PRE_ORDER")).toBe("UNKNOWN");
    expect(skuAvailabilitiesDtoSchema.parse([{ sku: "A", availability: "BACKORDER" }])).toEqual([
      { sku: "A", availability: "UNKNOWN" },
    ]);
  });

  it("still rejects an availability that is missing or not a string", () => {
    expect(availabilitySchema.safeParse(undefined).success).toBe(false);
    expect(availabilitySchema.safeParse(3).success).toBe(false);
  });

  it("accepts the ids the BE really sends, RFC version/variant bits or not (dev data, 2026-10-20)", () => {
    // Java UUID takes any 8-4-4-4-12 hex; these came back from the dev catalogue.
    const ids = ["e5c50b95-014a-18a3-7a2b-5fd7a1dcb8ed", "d2738a4c-38f0-d893-b2d5-349038e4bb20"];
    const page = catalogVariantCardPageDtoSchema.safeParse({
      ...bePage(),
      items: ids.map((id) => ({ ...beCard, variantId: id, productId: id })),
    });
    expect(page.success).toBe(true);
    const image = { ...beGallery.images[0], id: ids[0], variantId: ids[1] };
    expect(catalogGalleryDtoSchema.safeParse({ images: [image] }).success).toBe(true);
    expect(
      catalogVariantCardPageDtoSchema.safeParse({
        ...bePage(),
        items: [{ ...beCard, productId: "nope" }],
      }).success,
    ).toBe(false);
  });

  it("parses a search page cut at the 500 window, and the completions made from it", () => {
    const page = catalogVariantCardPageDtoSchema.parse({
      ...bePage(),
      size: 20,
      totalElements: 500,
      totalPages: 25,
      hasNext: true,
    });
    expect(page.totalElements).toBe(500);
    expect(
      searchSuggestionsDtoSchema.parse([
        { title: "Ly giấy", slug: "cup-paper-8oz-wht", sku: "CUP-1" },
      ]),
    ).toHaveLength(1);
    expect(searchSuggestionsDtoSchema.safeParse([{ title: "Ly giấy" }]).success).toBe(false);
  });
});

describe("catalogue inputs refuse what the BE refuses", () => {
  it("accepts the BE sorts and refuses price (SCRUM-428) and anything else", () => {
    for (const sort of ["relevance", "newest", "title"]) {
      expect(catalogListInputSchema.safeParse({ sort, page: 0, size: 12 }).success).toBe(true);
    }
    expect(catalogListInputSchema.safeParse({ sort: "price", page: 0, size: 12 }).success).toBe(
      false,
    );
  });

  it("bounds the search text (100), the page and the page size (1..200)", () => {
    expect(
      catalogListInputSchema.safeParse({ q: "x".repeat(100), page: 0, size: 12 }).success,
    ).toBe(true);
    expect(
      catalogListInputSchema.safeParse({ q: "x".repeat(101), page: 0, size: 12 }).success,
    ).toBe(false);
    expect(catalogListInputSchema.safeParse({ page: -1, size: 12 }).success).toBe(false);
    expect(catalogListInputSchema.safeParse({ page: 0, size: 0 }).success).toBe(false);
    expect(catalogListInputSchema.safeParse({ page: 0, size: 201 }).success).toBe(false);
  });

  it("drops a blank search text", () => {
    expect(catalogListInputSchema.parse({ q: "   ", page: 0, size: 12 }).q).toBeUndefined();
  });

  it("asks suggestions only for 2 to 100 characters, and at most 10 results", () => {
    expect(suggestionInputSchema.safeParse({ q: "l" }).success).toBe(false);
    expect(suggestionInputSchema.safeParse({ q: " l " }).success).toBe(false);
    expect(suggestionInputSchema.safeParse({ q: "ly" }).success).toBe(true);
    expect(suggestionInputSchema.safeParse({ q: "ly", limit: 11 }).success).toBe(false);
  });

  it("normalises SKUs to upper case and refuses what BE Sku refuses", () => {
    expect(skuListInputSchema.parse([" cup-paper-8oz-wht "])).toEqual(["CUP-PAPER-8OZ-WHT"]);
    expect(skuListInputSchema.safeParse([]).success).toBe(false);
    expect(skuListInputSchema.safeParse(["-LEADING-SEPARATOR"]).success).toBe(false);
    expect(skuListInputSchema.safeParse(["HAS SPACE"]).success).toBe(false);
    expect(skuListInputSchema.safeParse(["A".repeat(65)]).success).toBe(false);
    expect(skuListInputSchema.safeParse(["A.b_c-1"]).success).toBe(true);
    expect(
      skuListInputSchema.safeParse(Array.from({ length: 51 }, (_, i) => `S${i}`)).success,
    ).toBe(false);
  });
});

describe("suggestion text is normalised like the BE (SearchQueryNormalizer) before asking", () => {
  it("folds accents and turns anything that is not a letter or digit into a word break", () => {
    expect(normalizeSearchText("  Bàn GỖ!!  (đẹp) ")).toBe("Ban GO dep");
    expect(normalizeSearchText("SOFA-3S_grey")).toBe("SOFA 3S grey");
    expect(normalizeSearchText("ô̂")).toBe("o"); // combining marks typed decomposed
  });

  it("asks only when at least 2 letters or digits are left, by code points", () => {
    expect(suggestionQueryOf("ly")).toBe("ly");
    expect(suggestionQueryOf(" ly ")).toBe("ly");
    // One letter plus punctuation would pass a naive length check and make the BE answer 400.
    for (const text of ["l", "l!", "  l  ", "!!", "-- --", "()", ""]) {
      expect(suggestionQueryOf(text)).toBeUndefined();
    }
    expect(suggestionQueryOf("l 1")).toBe("l 1"); // "l 1" is 3 characters once normalised
  });

  it("does not ask for more than the BE's 100 code points (counted as code points, not UTF-16 units)", () => {
    expect(suggestionQueryOf("a".repeat(100))).toBeDefined();
    expect(suggestionQueryOf("a".repeat(101))).toBeUndefined();
    // 100 astral code points are 200 UTF-16 units: still within the BE's limit.
    expect(suggestionQueryOf("𝒜".repeat(100))).toBeDefined();
    expect(suggestionQueryOf("𝒜".repeat(101))).toBeUndefined();
  });

  it("applies the same counting to the list's search text", () => {
    expect(
      catalogListInputSchema.safeParse({ q: "𝒜".repeat(100), page: 0, size: 12 }).success,
    ).toBe(true);
    expect(
      catalogListInputSchema.safeParse({ q: "𝒜".repeat(101), page: 0, size: 12 }).success,
    ).toBe(false);
  });
});
