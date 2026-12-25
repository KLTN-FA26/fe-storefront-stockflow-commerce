import { STORE_ROUTES } from "@/constants";
import { goodsPhoto } from "@/lib/catalog/goods-photo";
import { goodsWords } from "@/lib/catalog/goods-words";

import { lookWordOf } from "./kinds";

import type { ProductGridItem } from "@/components/storefront/product-grid";
import type { CatalogVariantCard } from "./types";

/**
 * The variants of a list as their cards show them. Two that would read the same (one product, no name of their own) also
 * show their codes. `mayDesign` leaves the way to the design tool out where it would lead nowhere.
 */
export function toCards(
  variants: readonly CatalogVariantCard[],
  mayDesign: (slug: string) => boolean | undefined = () => true,
): ProductGridItem[] {
  const read = variants.map((variant) => {
    const said = goodsWords(variant.title, variant.sku);
    // By our own photograph of its kind its look is known; a picture the shop sends speaks for itself.
    const look = goodsPhoto(variant.primaryImageUrl) ? null : lookWordOf(variant);
    const words = { ...said, note: said.note ?? look };
    return { variant, words, asRead: [words.name, words.note, words.size].join("|") };
  });
  return read.map(({ variant, words, asRead }) => ({
    id: variant.slug,
    href: STORE_ROUTES.catalog.detail(variant.slug),
    ...words,
    said: [variant.sku, variant.title],
    imageSrc: variant.primaryImageUrl,
    askHref: STORE_ROUTES.chat.about("VARIANT", variant.variantId),
    ...(mayDesign(variant.slug) === false ? {} : { actionKey: variant.slug }),
    ...(read.filter((other) => other.asRead === asRead).length > 1 ? { sku: variant.sku } : {}),
  }));
}
