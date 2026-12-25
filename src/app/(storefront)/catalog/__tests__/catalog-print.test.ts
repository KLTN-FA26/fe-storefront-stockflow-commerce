import { describe, expect, it } from "vitest";

import { MOCK_PRINT_FACTS } from "@/lib/api/mock-site-info";
import { printFactsDtoSchema } from "@/features/site-info/schemas";

import { catalogPrintOf } from "../catalog-print";

const facts = printFactsDtoSchema.parse(MOCK_PRINT_FACTS);

describe("catalogPrintOf", () => {
  it("takes the least of the minimums of the methods a kind of goods is printed with", () => {
    const kraftOnly = facts.methods.map((method) => ({
      ...method,
      minOrderQuantity: 5000,
      offers: method.offers.filter(({ productTypeCode }) => productTypeCode === "CUP_KRAFT"),
    }));
    const { least } = catalogPrintOf({
      ...facts,
      methods: [...kraftOnly, { ...kraftOnly[0]!, minOrderQuantity: 2000 }],
    });
    // A bowl is printed as goods of the kraft cup's stock; the print configuration has no type of its own for it.
    expect(least).toEqual({ CUP_KRAFT: 2000, BOWL_KRAFT: 2000 });
  });

  it("says something of every kind the print configuration can print", () => {
    expect(catalogPrintOf(facts).least).toEqual({
      CUP_PAPER_WHITE: 1000,
      CUP_KRAFT: 1000,
      CUP_PET: 1000,
      CUP_PP: 1000,
      BOWL_KRAFT: 1000,
      BOX_WHITE: 1000,
      BAG_KRAFT_BROWN: 1000,
      BAG_KRAFT_WHITE: 1000,
    });
  });

  it("says no least quantity when no method declares one, and nothing without methods", () => {
    const silent = facts.methods.map((method) => ({ ...method, minOrderQuantity: null }));
    expect(catalogPrintOf({ ...facts, methods: silent }).least).toEqual({});
    expect(catalogPrintOf({ productTypes: [], methods: [] }).least).toEqual({});
  });
});
