import type { ProductCode } from "@/content/pages/products";
import { formatNumber } from "@/lib/format/number";

import { QUANTITIES, type Quantity } from "./quantities";

/**
 * What OTHER printers ask on their own sites for printed cups and bags, per piece, in dong. Not this company's prices:
 * an order's price is quoted by Sales from the design and the quantity. Every figure is copied from sections 2.1 to
 * 2.5 of GIA-THAM-KHAO-THI-TRUONG.md (pages read on 22/12/2026).
 *
 * Like is compared with like: in a row stand only printers of one-colour prints with a figure at every quantity the row
 * answers for, so its range never moves because another printer has joined it. That leaves out the offset prices (S1,
 * S6, S8), the printers that name one quantity only (S4, S5), S3, which asks less than a blank cup costs, and S2, whose
 * page does not say that the print is in its price.
 */
export const MARKET_PRICES_READ_ON = "2026-12-22";

const S1 = "https://lygiaythanhtam.com/";
const S8 = "https://hkprint.vn/ly-giay-1-lop-in-theo-yeu-cau";
const S11 = "https://inbimi.com/in-ly-nhua/";
const S12 = "https://mayinluaa3.com/gia-in-ly-nhua-bang-gia-chi-tiet-2024/";
const S14 = "https://hunufa.vn/in-ly-nhua-in-coc-nhua";
const S15 = "https://inlythanhtien.com/in-ly-giay/";
const S18 = "https://invinhtri.vn/san-pham/in-tui-giay-kraft/";
const S19 = "https://inbacviet.com.vn/sanpham/in-tui-giay-kraft-gia-re-tai-ha-noi/";

/** One price, the lowest and the highest of the qualities a page lists, or none. */
type Asked = number | readonly [low: number, high: number] | null;

/** What a page asks at each of the `QUANTITIES`, in their order. */
interface Page {
  url: string;
  asks: readonly [Asked, Asked, Asked];
}

export interface MarketPriceRow {
  /** Which of the pictured products it is, what a buyer calls it, and in which size. */
  code: ProductCode;
  product: string;
  size: string;
  /** What is printed on it, as far as every page of the row says it. */
  print: "in 1 màu" | "đã in";
  pages: readonly Page[];
  /** What a page writes beside its figure that the range alone does not say. */
  note?: string;
}

export interface MarketRange {
  low: number;
  high: number;
}

const page = (url: string, ...asks: [Asked, Asked, Asked]): Page => ({ url, asks });

export const MARKET_PRICES: readonly MarketPriceRow[] = [
  {
    code: "CUP_PAPER_WHITE",
    product: "Ly giấy",
    size: "12oz",
    print: "in 1 màu",
    pages: [
      page(S1, 1380, 980, 960),
      page(S8, 1190, 990, 980),
      page(S15, [1100, 1400], [900, 1100], [800, 1000]),
    ],
  },
  {
    code: "CUP_PAPER_WHITE",
    product: "Ly giấy",
    size: "16oz",
    print: "in 1 màu",
    pages: [
      page(S1, 1530, 1130, 1110),
      page(S8, 1270, 1070, 1060),
      page(S15, [1100, 1400], [900, 1100], [800, 1000]),
    ],
  },
  {
    code: "CUP_PET",
    product: "Ly nhựa PET",
    size: "360 ml",
    print: "in 1 màu",
    pages: [
      page(S12, [950, 1200], [950, 1200], [800, 950]),
      page(S14, [700, 950], [670, 920], null),
    ],
  },
  {
    code: "CUP_PET",
    product: "Ly nhựa PET",
    size: "500 ml",
    print: "in 1 màu",
    pages: [
      page(S12, [1050, 1350], [1050, 1350], [900, 1100]),
      page(S14, [780, 885], [750, 855], null),
    ],
  },
  {
    code: "CUP_PP",
    product: "Ly nhựa PP",
    size: "360 ml",
    print: "in 1 màu",
    pages: [
      page(S11, [680, 770], [510, 593], [480, 563]),
      page(S12, [950, 1200], [950, 1200], [800, 950]),
    ],
  },
  {
    code: "CUP_PP",
    product: "Ly nhựa PP",
    size: "500 ml",
    print: "in 1 màu",
    pages: [
      page(S11, [720, 888], [533, 698], [503, 668]),
      page(S12, [1050, 1350], [1050, 1350], [900, 1100]),
    ],
  },
  {
    code: "BAG_KRAFT_BROWN",
    product: "Túi kraft nâu",
    size: "20 × 30 × 10 cm",
    print: "đã in",
    pages: [page(S18, 5500, null, null), page(S19, 3900, null, null)],
    note: "3.900 đồng là giá “từ” của inbacviet.com.vn.",
  },
];

/** What a row's pages ask between them at a quantity; null unless two or more have a figure there, and all of them. */
export function rangeOf(row: MarketPriceRow, quantity: Quantity): MarketRange | null {
  const asks = row.pages.map(({ asks }) => asks[QUANTITIES.indexOf(quantity)] ?? null);
  const all = asks.flatMap((asked) => asked ?? []);
  if (asks.length < 2 || asks.includes(null)) return null;
  return { low: Math.min(...all), high: Math.max(...all) };
}

/** The rows of a product, one for each of its sizes; none when no two printers publish the same thing. */
export const rowsOf = (code: string) => MARKET_PRICES.filter((row) => row.code === code);

export const formatRange = ({ low, high }: MarketRange) =>
  `${formatNumber(low)} – ${formatNumber(high)}`;
