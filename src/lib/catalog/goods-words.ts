/**
 * What tells one of our goods from the next: its size, read from its name or its code, and the words that are left once
 * the size is said by itself. Shared by the catalogue and by the goods a project can begin with.
 */

const VOLUME = /(\d+(?:[.,]\d+)?)\s?(oz|ml|lít|l)(?![\p{L}\d])/iu;
const LETTER = /(?:^|[^\p{L}\d])(?:cỡ|size)\s*(XS|S|M|L|XL|XXL)(?![\p{L}\d])/iu;
const SIDES =
  /(\d+(?:[.,]\d+)?)\s?[x×]\s?(\d+(?:[.,]\d+)?)(?:\s?[x×]\s?(\d+(?:[.,]\d+)?))?\s?(cm|mm)?(?![\p{L}\d])/iu;
/** A size of clothes at the end of a code, or between two of its hyphens: BAG-KRAFT-M. */
const CODE_LETTER = /-(XS|S|M|L|XL|XXL)(?:-|$)/;

const LETTERS = ["XS", "S", "M", "L", "XL", "XXL"];

/** The size as its name says it; null when it does not. */
function sizeIn(text: string): string | null {
  const sides = SIDES.exec(text);
  if (sides) return `${sides.slice(1, 4).filter(Boolean).join("×")} ${sides[4] ?? "cm"}`;
  const volume = VOLUME.exec(text);
  if (volume) return `${volume[1]}${volume[2]!.toLowerCase()}`;
  return LETTER.exec(text)?.[1]?.toUpperCase() ?? null;
}

/** "8oz", "500ml", "M", "20×10×25 cm": from the name, else from the SKU code; null when neither says it. */
export const goodsSize = (title: string, sku = ""): string | null =>
  sizeIn(title) ?? sizeIn(sku) ?? CODE_LETTER.exec(sku)?.[1] ?? null;

/** A size that stands by itself, not in the middle of a name: "12 oz", "1 lít", "cỡ L". */
export const sizeSaid = (size: string): string =>
  LETTERS.includes(size) ? `cỡ ${size}` : size.replace(/^([\d.,]+)(?=\p{L})/u, "$1 ");

/** A name without its size, which stands beside it by itself. */
const withoutSize = (text: string) =>
  text
    .replace(SIDES, " ")
    .replace(VOLUME, " ")
    .replace(LETTER, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—·,:]+|[\s\-–—·,:]+$/g, "");

const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}\d]+/u);

export interface GoodsWords {
  name: string;
  /** What the variant adds to the product's name, as it writes it: "trắng", "kraft". */
  note: string | null;
  size: string | null;
}

/** A card's title ("Product · variant", as the BE writes it) in the parts a customer tells goods apart by. */
export function goodsWords(title: string, sku = ""): GoodsWords {
  const [product = title, ...variant] = title.split(" · ");
  const known = new Set(wordsOf(product));
  const note = withoutSize(variant.join(" "))
    .split(" ")
    .filter((word) => !wordsOf(word).every((part) => part === "" || known.has(part)))
    .join(" ");
  return {
    name: withoutSize(product) || product,
    note: note || null,
    size: goodsSize(title, sku),
  };
}

/** The goods in one line, no word of it twice: "Ly giấy 2 lớp 8 oz trắng", "Hộp giấy mang đi cỡ M". */
export function goodsTitle(title: string, sku = ""): string {
  const { name, size, note } = goodsWords(title, sku);
  // "Túi giấy kraft cỡ nhỏ" says its size already, whatever its code adds.
  const told = size && LETTERS.includes(size) && wordsOf(name).includes("cỡ");
  const sized = size && !told ? sizeSaid(size) : null;
  return [name, sized, note].filter(Boolean).join(" ");
}

/** For a heading in large letters: a figure stays on the line of what it counts, "2 lớp", "16 oz". */
export const withFigures = (text: string): string => text.replace(/(\d) (?=\p{L})/gu, "$1\u00a0");

const MILLILITRES: Readonly<Record<string, number>> = { oz: 29.57, ml: 1, l: 1000, lít: 1000 };

/** How much a size holds, or its place among the letters; null for one that cannot be ranked. */
function measure(size: string | null): { by: "volume" | "letter"; value: number } | null {
  if (!size) return null;
  const [, number, unit] = VOLUME.exec(size) ?? [];
  if (number && unit) {
    return {
      by: "volume",
      value: Number(number.replace(",", ".")) * (MILLILITRES[unit.toLowerCase()] ?? 1),
    };
  }
  const letter = LETTERS.indexOf(size);
  return letter < 0 ? null : { by: "letter", value: letter };
}

/** From the smallest to the largest; what says no size comes last. */
export function bySize(a: string | null, b: string | null): number {
  const rank = (size: string | null) => measure(size)?.value ?? Number.MAX_VALUE;
  return rank(a) - rank(b);
}

const between = (value: number, low: number, high: number) =>
  Math.min(Math.max((value - low) / (high - low), 0), 1);

/**
 * How tall goods stand in their field, in shares of it, so that a row shows which is the larger one before any figure is
 * read. The differences are smaller than on the table, or the small ones would be lost in the field.
 */
export function goodsShare(size: string | null, least = 0.6, most = 0.8): number {
  const measured = measure(size);
  if (!measured) return least + 0.6 * (most - least);
  const place =
    measured.by === "volume" ? between(measured.value, 150, 750) : between(measured.value, 1, 4);
  return least + place * (most - least);
}
