import { DeskSection } from "@/components/storefront/desk/desk-page";
import { ProductGrid } from "@/components/storefront/product-grid";
import { goodsPhoto } from "@/lib/catalog/goods-photo";

import { toCards } from "../card-items";
import { kindIdOf } from "../kinds";
import { PlainGoods } from "./plain-goods";

import type { CatalogVariantCard } from "../types";

/** Cups and bags have our own photograph; what else there is stands in a picture only with one of its own. */
const pictured = (card: CatalogVariantCard) =>
  kindIdOf(card) !== "OTHER" || goodsPhoto(card.primaryImageUrl) !== undefined;

export interface GoodsListProps {
  /** What this list is of, for a reader who does not see it. */
  label: string;
  variants: readonly CatalogVariantCard[];
  /** The heading over the goods without a picture, where they follow others. */
  plainTitle?: string;
  mayDesign: (slug: string) => boolean | undefined;
}

/** Goods large in their pictures, and those we have none of in lines after them. */
export function GoodsList({ label, plainTitle, variants, mayDesign }: GoodsListProps) {
  const cards = variants.filter(pictured);
  const plain = variants.filter((card) => !pictured(card));
  const lines = (
    <PlainGoods
      label={cards.length > 0 ? `${label}, chưa có hình` : label}
      variants={plain}
      mayDesign={mayDesign}
    />
  );
  return (
    <div className="space-y-14">
      {cards.length > 0 ? <ProductGrid label={label} products={toCards(cards, mayDesign)} /> : null}
      {plain.length === 0 ? null : plainTitle && cards.length > 0 ? (
        <DeskSection id="plain-goods-title" title={plainTitle}>
          {lines}
        </DeskSection>
      ) : (
        lines
      )}
    </div>
  );
}
