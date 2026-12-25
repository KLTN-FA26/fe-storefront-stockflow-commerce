"use client";

import { bySize, goodsSize } from "@/lib/catalog/goods-words";

import { groupByKind, kindIdOf } from "../kinds";
import { useMayDesign, useWholeCatalog } from "../queries";
import { GoodsShelf } from "./goods-shelf";

import type { CatalogVariantCard, CatalogVariantDetail } from "../types";

/** One row of them. */
const SHOWN = 3;

/**
 * What to look at next: the goods of its kind from its own size on, then the smaller ones, then other kinds until the row
 * is full. The variants of its own product are offered beside its name already; lids and boxes have no picture to show
 * and nothing in common but that, so beside one of them stand the cups and the bags.
 */
export function similarTo(
  variant: Pick<CatalogVariantDetail, "title" | "sku" | "productId">,
  goods: readonly CatalogVariantCard[],
): { title: string; variants: CatalogVariantCard[] } {
  const kind = kindIdOf(variant);
  const alike = kind !== "OTHER";
  const size = goodsSize(variant.title, variant.sku);
  const groups = groupByKind(
    goods.filter(({ productId }) => productId !== variant.productId),
    { bySizes: true },
  );
  const own = alike ? groups.find(({ id }) => id === kind) : undefined;
  const smaller = (card: CatalogVariantCard) => bySize(goodsSize(card.title, card.sku), size) < 0;
  const near = [
    ...(own?.cards.filter((card) => !smaller(card)) ?? []),
    ...(own?.cards.filter(smaller).reverse() ?? []),
  ].slice(0, SHOWN);
  if (own && near.length === SHOWN) return { title: `${own.name} khác`, variants: near };
  // One of each: a buyer of cups sees that there are bags too.
  const others = groups
    .filter(({ id }) => id !== kind && id !== "OTHER")
    .flatMap(({ cards }) => cards.slice(0, 1));
  return { title: "Sản phẩm khác", variants: [...near, ...others].slice(0, SHOWN) };
}

export function SimilarGoods({ variant }: { variant: CatalogVariantDetail }) {
  const { data } = useWholeCatalog(undefined);
  const mayDesign = useMayDesign();
  const { title, variants } = similarTo(variant, data?.items ?? []);
  if (variants.length === 0) return null;
  return <GoodsShelf id="similar-goods" title={title} variants={variants} mayDesign={mayDesign} />;
}
