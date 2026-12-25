import { describe, expect, it } from "vitest";

import { similarTo } from "../components/similar-goods";
import { beCard } from "./fixtures";

import type { CatalogVariantCard } from "../types";

const card = (sku: string, title: string, product = sku): CatalogVariantCard => ({
  ...beCard,
  sku,
  slug: sku.toLowerCase(),
  title,
  productId: product,
});
const W8 = card("CUP-8OZ", "Ly giấy 8oz", "p1");
const K8 = card("CUP-8OZ-KRAFT", "Ly giấy 8oz kraft", "p1");
const S8 = card("CUP-8OZ-SLIM", "Ly giấy 8oz dáng cao", "p1");
const W12 = card("CUP-12OZ", "Ly giấy 12oz");
const W16 = card("CUP-16OZ", "Ly giấy 16oz");
const W22 = card("CUP-22OZ", "Ly giấy 22oz");
const PET = card("CUP-PET-500ML", "Ly nhựa PET 500ml");
const BAG = card("BAG-KRAFT-M", "Túi giấy kraft");
const LID = card("LID-90MM", "Nắp ly 90 mm");
const BOX = card("BOX-M", "Hộp giấy mang đi");

const skus = (variant: CatalogVariantCard, goods: CatalogVariantCard[]) => {
  const { title, variants } = similarTo(variant, goods);
  return [title, ...variants.map(({ sku }) => sku)];
};

describe("similarTo", () => {
  it("shows its kind from its own size on, then the smaller ones, never its own product's", () => {
    expect(skus(W8, [W22, K8, S8, W8, W16, W12, PET])).toEqual([
      "Ly giấy trắng khác",
      W12.sku,
      W16.sku,
      W22.sku,
    ]);
    expect(skus(W16, [W8, W12, W16, W22])).toEqual([
      "Ly giấy trắng khác",
      W22.sku,
      W12.sku,
      W8.sku,
    ]);
  });

  it("fills the row with the other kinds where its own has too few", () => {
    expect(skus(PET, [PET, W12, W8, BAG, LID])).toEqual(["Sản phẩm khác", W8.sku, BAG.sku]);
  });

  it("shows the cups and the bags beside a lid or a box, not the other lids and boxes", () => {
    expect(skus(LID, [LID, BOX, W8, PET, BAG])).toEqual([
      "Sản phẩm khác",
      W8.sku,
      PET.sku,
      BAG.sku,
    ]);
  });

  it("is empty while there is nothing else", () => {
    expect(similarTo(W8, [W8, K8]).variants).toEqual([]);
  });
});
