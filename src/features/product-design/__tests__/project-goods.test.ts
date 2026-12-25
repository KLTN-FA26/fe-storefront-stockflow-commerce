import { describe, expect, it, vi } from "vitest";

import { goodsKind, goodsLook } from "@/components/storefront/desk/goods";

import { BARE_GOODS, goodsOf, inShowOrder, withPictures } from "../components/project-goods";
import { design } from "./fixtures";

import type {
  DesignableCatalogue,
  DesignableVariant,
} from "../components/new-design-dialog-products";

const id = (n: number) => `7c1f0a00-0000-4000-8000-0000000005${10 + n}`;

describe("goodsOf: what a design looks like", () => {
  it("shows its preview", () => {
    expect(goodsOf(design({ previewUrl: "/preview.png" })).src).toBe("/preview.png");
  });

  it("tells the goods from the product, never from the name the customer gave the design", () => {
    const cup = design({ name: "Túi và hộp Tết" });
    expect(goodsKind(...goodsOf(cup).said)).toBe("whiteCup");
  });
});

describe("inShowOrder: which designs stand for their project", () => {
  it("puts the approved first, then those with us, the drafts, and the deleted last", () => {
    const [gone, draft, sales, checked, approved] = [
      design({ id: id(1), status: "ARCHIVED" }),
      design({ id: id(2), status: "DRAFT" }),
      design({ id: id(3), status: "SALES_REVIEW" }),
      design({ id: id(4), status: "PENDING_REVIEW" }),
      design({ id: id(5), status: "APPROVED" }),
    ];
    expect(inShowOrder([gone, draft, sales, checked, approved]).map((shown) => shown.id)).toEqual([
      id(5),
      id(3),
      id(4),
      id(2),
      id(1),
    ]);
  });

  it("of two that stand alike shows the drawn one before the bare one", () => {
    const bare = design({ id: id(1) });
    const drawn = design({ id: id(2), previewUrl: "/preview.png" });
    expect(inShowOrder([bare, drawn]).map((shown) => shown.id)).toEqual([id(2), id(1)]);
  });

  it("leaves the project's own order as it is", () => {
    const designs = [design({ id: id(1) }), design({ id: id(2), status: "APPROVED" })];
    inShowOrder(designs);
    expect(designs.map((kept) => kept.id)).toEqual([id(1), id(2)]);
  });
});

it("invites with six bare goods, no two of them alike", () => {
  expect(new Set(BARE_GOODS.map((name) => goodsKind(name))).size).toBe(BARE_GOODS.length);
});

describe("withPictures: the catalogue of the dialog that starts a design", () => {
  const variant = (over: Partial<DesignableVariant>): DesignableVariant => ({
    slug: "cup-pet-500ml",
    sku: "CUP-PET-500ML",
    name: "Trong 500ml",
    ...over,
  });
  const ready = (variants: DesignableVariant[], image: string | null = null) =>
    ({
      status: "ready",
      onSearch: vi.fn(),
      products: [{ productId: "p1", title: "Ly nhựa PET", variants, image }],
      stale: false,
      more: null,
    }) satisfies DesignableCatalogue;
  const picturesOf = (catalogue: DesignableCatalogue) =>
    catalogue.status === "ready"
      ? catalogue.products.flatMap(({ variants }) => variants.map(({ image }) => image))
      : [];

  it("keeps the shop's own photographs: the variant's, else the product's", () => {
    const own = variant({ image: "https://cdn.example.vn/pet.jpg" });
    expect(
      picturesOf(withPictures(ready([own, variant({})], "https://cdn.example.vn/cups.jpg"))),
    ).toEqual(["https://cdn.example.vn/pet.jpg", "https://cdn.example.vn/cups.jpg"]);
  });

  it("shows the bare goods where there is none, or only the logo", () => {
    const bare = goodsLook("Ly nhựa PET trong").picture;
    expect(picturesOf(withPictures(ready([variant({}), variant({ image: "/logo.png" })])))).toEqual(
      [bare, bare],
    );
  });

  it("passes on a catalogue that is still read, or could not be", () => {
    const loading: DesignableCatalogue = { status: "loading", onSearch: vi.fn() };
    expect(withPictures(loading)).toBe(loading);
  });
});
