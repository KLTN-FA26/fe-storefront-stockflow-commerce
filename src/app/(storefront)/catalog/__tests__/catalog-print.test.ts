import { describe, expect, it } from "vitest";

import { MOCK_PRINT_FACTS } from "@/lib/api/mock-site-info";
import { printFactsDtoSchema } from "@/features/site-info/schemas";

import { catalogPrintOf } from "../catalog-print";

const facts = printFactsDtoSchema.parse(MOCK_PRINT_FACTS);

describe("catalogPrintOf", () => {
  it("puts each method under the kinds of goods it prints, once, and takes the least of their minimums", () => {
    expect(catalogPrintOf(facts)).toEqual({
      least: 1000,
      methods: {
        "ly-giay": ["In lụa", "In offset", "In flexo"],
        "ly-nhua": ["In lụa", "In offset khô"],
        "tui-giay": ["In lụa", "In offset", "In flexo"],
      },
    });
  });

  it("says no least quantity when no method declares one, and nothing without methods", () => {
    const silent = facts.methods.map((method) => ({ ...method, minOrderQuantity: null }));
    expect(catalogPrintOf({ ...facts, methods: silent }).least).toBeNull();
    expect(catalogPrintOf({ productTypes: [], methods: [] })).toEqual({ least: null, methods: {} });
  });
});
