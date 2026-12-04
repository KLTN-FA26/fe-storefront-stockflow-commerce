import { beforeEach, describe, expect, it, vi } from "vitest";

import LegacyProductPage from "../[slug]/page";
import OldProductPage from "../products/[slug]/page";
import CatalogProductsIndex from "../products/page";

const redirect = vi.hoisted(() =>
  vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
);
vi.mock("next/navigation", () => ({ redirect }));

beforeEach(() => {
  redirect.mockClear();
});

/** Products have no page since the storefront went by variant: old links go to the catalogue (kltn-docs 13 Q5). */
describe("old catalogue URLs", () => {
  it("sends /catalog/{slug} to the catalogue", () => {
    expect(() => LegacyProductPage()).toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/catalog");
  });

  it("sends /catalog/products/{slug} to the catalogue", () => {
    expect(() => OldProductPage()).toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/catalog");
  });

  it("sends the bare /catalog/products to the catalogue", () => {
    expect(() => CatalogProductsIndex()).toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/catalog");
  });
});
