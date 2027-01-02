import { goodsPhoto } from "@/lib/catalog/goods-photo";

import type { CatalogVariantCard } from "./types";

/**
 * The photograph of the variant that goods of a deal were made from. A deal names a customer's own SKU, whose name is
 * the variant's with the customer's after it ("Ly nhựa PET in logo - 16 oz - Công ty ..."). Goods told by less than the
 * whole name of a variant have none: another size's would be the wrong thing.
 */
export function photoOfGoods(
  cards: readonly Pick<CatalogVariantCard, "sku" | "title" | "primaryImageUrl">[],
  said: readonly (string | null | undefined)[],
): string | undefined {
  const [card] = cards
    .filter(({ sku, title }) =>
      said.some((each) => each === sku || each === title || each?.startsWith(`${title} - `)),
    )
    .sort((one, other) => other.title.length - one.title.length);
  return goodsPhoto(card?.primaryImageUrl);
}
