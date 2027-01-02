"use client";

import { DeskSection } from "@/components/storefront/desk/desk-page";

import { groupByKind, kindIdOf } from "../kinds";
import { useMayDesign, useWholeCatalog } from "../queries";
import { GoodsList } from "./goods-list";
import { KindGoods } from "./kind-goods";

import type { CatalogVariantCard, CatalogVariantDetail } from "../types";

/** One row of them. */
const SHOWN = 4;

/**
 * What to look at next, under the variant: all the others of its kind and of its product. Lids and boxes have nothing in
 * common but that they are none of the kinds: theirs are the product's alone. With none, one of each other kind.
 */
export function similarTo(
  variant: Pick<CatalogVariantDetail, "title" | "sku" | "productId">,
  goods: readonly CatalogVariantCard[],
): { alike: boolean; variants: CatalogVariantCard[] } {
  const kind = kindIdOf(variant);
  const related = goods.filter(
    (card) =>
      card.sku !== variant.sku &&
      (card.productId === variant.productId || (kind !== "OTHER" && kindIdOf(card) === kind)),
  );
  if (related.length > 0) return { alike: true, variants: related };
  const others = groupByKind(goods, { bySizes: true })
    .filter(({ id }) => id !== kind && id !== "OTHER")
    .flatMap(({ cards }) => cards.slice(0, 1));
  return { alike: false, variants: others.slice(0, SHOWN) };
}

export function SimilarGoods({ variant }: { variant: CatalogVariantDetail }) {
  const { data } = useWholeCatalog(undefined);
  const mayDesign = useMayDesign();
  const { alike, variants } = similarTo(variant, data?.items ?? []);
  if (variants.length === 0) return null;
  const title = alike ? "Mẫu khác cùng loại" : "Sản phẩm khác";
  return (
    <DeskSection id="similar-goods" title={<span className="text-section">{title}</span>}>
      {alike && kindIdOf(variant) !== "OTHER" ? (
        <KindGoods label={title} variants={variants} mayDesign={mayDesign} />
      ) : (
        <GoodsList label={title} variants={variants} mayDesign={mayDesign} />
      )}
    </DeskSection>
  );
}
