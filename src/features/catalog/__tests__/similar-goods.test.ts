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
const W22 = card("CUP-22OZ", "Ly giấy 22oz");
const PET = card("CUP-PET-500ML", "Ly nhựa PET 500ml");
const BAG = card("BAG-KRAFT-M", "Túi giấy kraft");
const LID = card("LID-90MM", "Nắp ly 90 mm");
const BOX = card("BOX-M", "Hộp giấy mang đi");

const skus = (variant: CatalogVariantCard, goods: CatalogVariantCard[]) => {
  const { alike, variants } = similarTo(variant, goods);
  return [alike, ...variants.map(({ sku }) => sku)];
};

describe("similarTo", () => {
  it("is every other variant of its kind and of its product, never itself", () => {
    expect(skus(W8, [W22, K8, S8, W8, W12, PET])).toEqual([true, W22.sku, K8.sku, S8.sku, W12.sku]);
  });

  it("is one of each other kind where it is the only one of its own", () => {
    expect(skus(PET, [PET, W12, W8, BAG, LID])).toEqual([false, W8.sku, BAG.sku]);
  });

  it("does not take the other lids and boxes for the same kind as a lid", () => {
    expect(skus(LID, [LID, BOX, W8, PET, BAG])).toEqual([false, W8.sku, PET.sku, BAG.sku]);
  });

  it("is empty while there is nothing else", () => {
    expect(similarTo(W8, [W8]).variants).toEqual([]);
  });
});
