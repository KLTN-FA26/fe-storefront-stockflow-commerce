import { describe, expect, it } from "vitest";

import { toCards } from "../card-items";
import { beCard } from "./fixtures";

import type { CatalogVariantCard } from "../types";

const plain = { ...beCard, sku: "LY-01", slug: "ly-01", title: "Ly giấy" };

describe("toCards", () => {
  it("opens the variant's page, asks about it, and names it in parts", () => {
    expect(toCards([beCard])).toEqual([
      expect.objectContaining({
        id: beCard.slug,
        href: "/catalog/variants/cup-paper-8oz-wht",
        askHref: `/chat/new?kind=VARIANT&id=${beCard.variantId}`,
        name: "Ly giấy 2 lớp",
        note: "trắng",
        size: "8oz",
      }),
    ]);
  });

  it("shows the code only on the cards that would read the same without it", () => {
    const cards = toCards([beCard, plain, { ...plain, sku: "LY-02", slug: "ly-02" }]);
    expect(cards.map(({ sku }) => sku)).toEqual([undefined, "LY-01", "LY-02"]);
  });

  it("tells the look of one whose name does not, by our photograph of its kind; never of a picture of its own", () => {
    const noteOf = (over: Partial<CatalogVariantCard>) => toCards([{ ...plain, ...over }])[0]!.note;
    expect(noteOf({ title: "Ly nhựa PET 500ml" })).toBe("trong");
    expect(noteOf({ title: "Ly giấy kraft 12oz" })).toBeNull();
    expect(noteOf({ primaryImageUrl: "https://cdn.example.vn/p/ly.jpg" })).toBeNull();
  });

  it("leaves out the way to the design tool once it is known to lead nowhere, not before", () => {
    const keys = (mayDesign: (slug: string) => boolean | undefined) =>
      toCards([beCard], mayDesign).map(({ actionKey }) => actionKey);
    expect(keys(() => true)).toEqual([beCard.slug]);
    expect(keys(() => undefined)).toEqual([beCard.slug]);
    expect(keys(() => false)).toEqual([undefined]);
  });
});
