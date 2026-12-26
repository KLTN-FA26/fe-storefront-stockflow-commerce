import { formatNumber } from "@/lib/format/number";

/** One kind of goods of a deal, as it is shown wherever the deal is spoken of. */
export interface Good {
  /** The picture of its design, once it has been drawn. */
  src: string | null;
  /** The words it is told by: the design's name first, then the product, the variant, the code. */
  said: readonly (string | null | undefined)[];
  /** Whose picture it is, where the goods are a project's: what a paper asked is found among them by it. */
  designId?: string;
}

/** What the customer knows one of the goods by: the first of its words. */
export const goodNameOf = (good: Pick<Good, "said"> | null | undefined): string | null =>
  good?.said.find((word) => word?.trim())?.trim() ?? null;

/** All the goods of a deal in one name, as the covers of the pages say it; "và 2 mặt hàng khác" is never cut in two. */
export function goodsNameOf(goods: readonly Good[]): string | null {
  const first = goodNameOf(goods[0]);
  const others = goods.length - 1;
  return first && others > 0
    ? `${first} ${`và ${formatNumber(others)} mặt hàng khác`.replaceAll(" ", "\u00a0")}`
    : first;
}

/** What a paper itself says of its goods, line by line. */
export interface NamedLine {
  name?: string | null | undefined;
  sku?: string | null | undefined;
}

/** Of an order's goods, those a paper names; one it does not find there is told by the paper's own words. */
export const goodsAmong = (goods: readonly Good[], lines: readonly NamedLine[]): Good[] =>
  lines.map(({ name, sku }) => {
    const by = (word: string | null | undefined) =>
      word ? goods.find(({ said }) => said.includes(word)) : undefined;
    return by(sku) ?? by(name) ?? { src: null, said: [name, sku] };
  });
