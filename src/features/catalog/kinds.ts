import { goodsKind, type GoodsKind } from "@/components/storefront/desk/goods";
import { bySize, goodsSize } from "@/lib/catalog/goods-words";

import type { CatalogVariantCard } from "./types";

/** The kinds of goods a customer looks for, in the order they stand in. */
export const KIND_IDS = ["ly-giay", "ly-nhua", "tui-giay", "khac"] as const;
export type KindId = (typeof KIND_IDS)[number];

export const KIND_NAMES: Readonly<Record<KindId, string>> = {
  "ly-giay": "Ly giấy",
  "ly-nhua": "Ly nhựa",
  "tui-giay": "Túi giấy",
  khac: "Khác",
};

const KIND_OF: Readonly<Record<GoodsKind, KindId>> = {
  whiteCup: "ly-giay",
  kraftCup: "ly-giay",
  clearCup: "ly-nhua",
  milkyCup: "ly-nhua",
  kraftBag: "tui-giay",
  whiteBag: "tui-giay",
  carton: "khac",
};

/** What the print configuration says of the catalogue, composed by the page: catalog never imports site-info. */
export interface CatalogPrint {
  /** The fewest pieces any method is worth setting up for. */
  least: number | null;
  /** The methods each kind of goods is printed by. */
  methods: Partial<Record<KindId, readonly string[]>>;
}

type Named = Pick<CatalogVariantCard, "title" | "sku">;

const lookOf = ({ sku, title }: Named) => goodsKind(sku, title);

/** The one word a customer tells the look of a kind by, as the photograph we show for it. */
const LOOK_WORD: Readonly<Record<GoodsKind, string | null>> = {
  whiteCup: "trắng",
  kraftCup: "kraft",
  clearCup: "trong",
  milkyCup: "mờ",
  kraftBag: "kraft",
  whiteBag: "trắng",
  carton: null,
};

/** "trắng" for a "Ly giấy 2 lớp" we show as a white cup; null when its name says it already. */
export function lookWordOf(card: Named): string | null {
  const word = LOOK_WORD[lookOf(card)];
  return word && !card.title.toLowerCase().includes(word) ? word : null;
}

/** The BE names no kind of goods (it has no categories, docs A12): it is read from what the variant is called. */
export const kindIdOf = (card: Named): KindId => KIND_OF[lookOf(card)];

export interface KindGroup<Card extends Named> {
  id: KindId;
  name: string;
  cards: Card[];
}

/**
 * The goods by their kinds, the kinds there are none of left out. `bySizes` puts the small ones first and the white one
 * before the brown one of its size; without it they keep the order they came in.
 */
export function groupByKind<Card extends Named>(
  cards: readonly Card[],
  { bySizes }: { bySizes: boolean },
): KindGroup<Card>[] {
  const looks = Object.keys(KIND_OF);
  const inOrder = (a: Card, b: Card) =>
    bySize(goodsSize(a.title, a.sku), goodsSize(b.title, b.sku)) ||
    looks.indexOf(lookOf(a)) - looks.indexOf(lookOf(b));
  return KIND_IDS.flatMap((id) => {
    const own = cards.filter((card) => kindIdOf(card) === id);
    if (own.length === 0) return [];
    return [{ id, name: KIND_NAMES[id], cards: bySizes ? own.sort(inOrder) : own }];
  });
}
