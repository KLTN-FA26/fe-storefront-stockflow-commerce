import { goodsKind, goodsLook, type GoodsKind } from "@/components/storefront/desk/goods";
import { productAnchor, PRODUCTS, type ProductCode } from "@/content/pages/products";
import { bySize, goodsSize, goodsWords } from "@/lib/catalog/goods-words";

import type { CatalogVariantCard } from "./types";

/** A kind of goods is a product of the public page of the products, so that a press on one there finds it here. */
export type KindId = ProductCode | "OTHER";

const OTHER = { id: "OTHER", name: "Khác" } as const;

/** The kinds as that page names them, in its order, and what is none of them last. */
export const KINDS: readonly { id: KindId; name: string }[] = [
  ...PRODUCTS.items.map(({ code, name }) => ({ id: code, name })),
  OTHER,
];

export const kindName = (id: KindId): string =>
  KINDS.find((kind) => kind.id === id)?.name ?? OTHER.name;

/** A kind as an address says it: the product's own place on the public page. */
export const kindAnchor = (id: KindId): string => (id === "OTHER" ? "khac" : productAnchor(id));

export const kindAt = (anchor: string): KindId | null =>
  KINDS.find(({ id }) => kindAnchor(id) === anchor)?.id ?? null;

const KIND_OF: Readonly<Record<GoodsKind, KindId>> = {
  whiteCup: "CUP_PAPER_WHITE",
  kraftCup: "CUP_KRAFT",
  clearCup: "CUP_PET",
  milkyCup: "CUP_PP",
  bowl: "BOWL_KRAFT",
  cakeBox: "BOX_WHITE",
  kraftBag: "BAG_KRAFT_BROWN",
  whiteBag: "BAG_KRAFT_WHITE",
  carton: "OTHER",
};

/** What the print configuration says of the catalogue, composed by the page: catalog never imports site-info. */
export interface CatalogPrint {
  /** The fewest pieces a kind of goods is worth setting up for. */
  least: Partial<Record<KindId, number>>;
}

type Named = Pick<CatalogVariantCard, "title" | "sku">;

const lookOf = ({ sku, title }: Named) => goodsKind(sku, title);

/** The one word a customer tells the look of a kind by, as the photograph we show for it. */
const LOOK_WORD: Readonly<Record<GoodsKind, string | null>> = {
  whiteCup: "trắng",
  kraftCup: "kraft",
  clearCup: "trong",
  milkyCup: "mờ",
  bowl: null,
  cakeBox: null,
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

/** The ground a kind stands on, everywhere the same. */
export const kindTone = (id: KindId) => goodsLook(id === "OTHER" ? null : kindName(id)).tone;

export interface KindGroup<Card extends Named> {
  id: KindId;
  name: string;
  cards: Card[];
}

/**
 * The goods by their kinds, the kinds there are none of left out. `bySizes` puts the small ones first; without it they
 * keep the order they came in.
 */
export function groupByKind<Card extends Named>(
  cards: readonly Card[],
  { bySizes }: { bySizes: boolean },
): KindGroup<Card>[] {
  const inOrder = (a: Card, b: Card) =>
    bySize(goodsSize(a.title, a.sku), goodsSize(b.title, b.sku));
  return KINDS.flatMap(({ id, name }) => {
    const own = cards.filter((card) => kindIdOf(card) === id);
    if (own.length === 0) return [];
    return [{ id, name, cards: bySizes ? own.sort(inOrder) : own }];
  });
}

/** One of the goods of a kind by what tells it from the others there: its size, and its make where there are two. */
export interface SizeOf<Card extends Named> {
  card: Card;
  /** "12oz"; null for one whose name says none. */
  size: string | null;
  /** "đáy bầu", among cups whose other names do not say it. */
  make: string | null;
}

const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\d]+/u)
    .filter(Boolean);

/**
 * The goods of one kind as a customer picks from them: the common make first, from small to large, then the others. What
 * all their names say is said by the kind; the words only some of them have are their make.
 */
export function sizesOf<Card extends Named>(cards: readonly Card[]): SizeOf<Card>[] {
  const read = cards.map((card) => {
    const { name, note, size } = goodsWords(card.title, card.sku);
    return { card, size, words: wordsOf([name, note].filter(Boolean).join(" ")) };
  });
  const common = read
    .map(({ words }) => new Set(words))
    .reduce<Set<string> | null>(
      (all, words) => (all ? new Set([...all].filter((word) => words.has(word))) : words),
      null,
    );
  const goods = read.map(({ card, size, words }) => ({
    card,
    size,
    make: words.filter((word) => !common?.has(word)).join(" ") || null,
  }));
  const makes = [...new Set(goods.map(({ make }) => make))].sort(
    (a, b) => Number(a !== null) - Number(b !== null),
  );
  return goods.sort(
    (a, b) => makes.indexOf(a.make) - makes.indexOf(b.make) || bySize(a.size, b.size),
  );
}

/** The size to begin with: the middle one of the common make, which most take. */
export const usualOf = <Card extends Named>(sizes: readonly SizeOf<Card>[]) => {
  const common = sizes.filter(({ make }) => make === sizes[0]?.make);
  return common[Math.floor((common.length - 1) / 2)];
};
