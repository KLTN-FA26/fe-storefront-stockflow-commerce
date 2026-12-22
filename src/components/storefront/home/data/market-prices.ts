import type { ProductCode } from "@/content/pages/products";

/**
 * Market reference prices: what OTHER printers publish on their own sites for printed cups and bags, per piece, in
 * dong. Not this company's prices - an order's price is quoted by Sales from the design and the quantity. Copied
 * from GIA-THAM-KHAO-THI-TRUONG.md section 5.1 (pages read on 22/12/2026); a cell is kept only when at least two
 * independent sources publish a figure at that quantity, else it is `null`. Source S3 (inantao.com) is left out, as
 * the research file's own "bỏ S3" ranges do: its page does not say the price includes printing. VAT and sample fees
 * differ by source (most pages do not say).
 */

export const MARKET_PRICES_READ_ON = "2026-12-22";

const SOURCES = {
  S1: "https://lygiaythanhtam.com/",
  S2: "https://inbimi.com/in-ly-giay",
  S4: "https://innhanhmientrung.com/bang-gia-in-ly-nhua-ly-giay-tai-in-nhanh-mien-trung/",
  S5: "https://giaytoongquamico.com/in-ly-giay-theo-yeu-cau",
  S6: "https://lynhuabinhminh.com/in-ly-giay/",
  S8: "https://hkprint.vn/ly-giay-1-lop-in-theo-yeu-cau",
  S11: "https://inlynhua.org/gia/",
  S11b: "https://inbimi.com/in-ly-nhua/",
  S12: "https://mayinluaa3.com/gia-in-ly-nhua-bang-gia-chi-tiet-2024/",
  S14: "https://hunufa.vn/in-ly-nhua-in-coc-nhua",
  S15: "https://inlythanhtien.com/in-ly-giay/",
  S18: "https://invinhtri.vn/san-pham/in-tui-giay-kraft/",
  S19: "https://inbacviet.com.vn/sanpham/in-tui-giay-kraft-gia-re-tai-ha-noi/",
} as const;

export const MARKET_QUANTITIES = [1000, 5000, 10000] as const;
export type MarketQuantity = (typeof MARKET_QUANTITIES)[number];

export interface MarketRange {
  low: number;
  high: number;
  /** The pages that publish a figure at this quantity. */
  sources: readonly string[];
}

export interface MarketPriceRow {
  product: string;
  /** Which of the pictured products it is, and in which size. */
  code: ProductCode;
  size: string;
  ranges: Record<MarketQuantity, MarketRange | null>;
}

const range = (low: number, high: number, ...sources: string[]): MarketRange => ({
  low,
  high,
  sources,
});

export const MARKET_PRICES: readonly MarketPriceRow[] = [
  {
    product: "Ly giấy 12oz",
    code: "CUP_PAPER_WHITE",
    size: "12oz",
    ranges: {
      1000: range(
        730,
        1400,
        SOURCES.S1,
        SOURCES.S2,
        SOURCES.S4,
        SOURCES.S5,
        SOURCES.S8,
        SOURCES.S15,
      ),
      5000: range(859, 1330, SOURCES.S1, SOURCES.S2, SOURCES.S8, SOURCES.S15),
      10000: range(800, 1440, SOURCES.S1, SOURCES.S2, SOURCES.S6, SOURCES.S8, SOURCES.S15),
    },
  },
  {
    product: "Ly giấy 16oz",
    code: "CUP_PAPER_WHITE",
    size: "16oz",
    ranges: {
      1000: range(760, 1530, SOURCES.S1, SOURCES.S2, SOURCES.S4, SOURCES.S8, SOURCES.S15),
      5000: range(900, 1360, SOURCES.S1, SOURCES.S2, SOURCES.S8, SOURCES.S15),
      10000: range(800, 1490, SOURCES.S1, SOURCES.S2, SOURCES.S6, SOURCES.S8, SOURCES.S15),
    },
  },
  {
    product: "Ly nhựa PET 360 ml",
    code: "CUP_PET",
    size: "360 ml",
    ranges: {
      1000: range(700, 1200, SOURCES.S4, SOURCES.S12, SOURCES.S14),
      5000: range(670, 1200, SOURCES.S12, SOURCES.S14),
      10000: null,
    },
  },
  {
    product: "Ly nhựa PET 500 ml",
    code: "CUP_PET",
    size: "500 ml",
    ranges: {
      1000: range(780, 1350, SOURCES.S4, SOURCES.S12, SOURCES.S14),
      5000: range(750, 1350, SOURCES.S12, SOURCES.S14),
      10000: null,
    },
  },
  {
    product: "Ly nhựa PP 360 ml",
    code: "CUP_PP",
    size: "360 ml",
    ranges: {
      1000: range(550, 1200, SOURCES.S4, SOURCES.S11, SOURCES.S12, SOURCES.S14),
      5000: range(510, 1200, SOURCES.S11, SOURCES.S12, SOURCES.S14),
      10000: range(480, 950, SOURCES.S11b, SOURCES.S12),
    },
  },
  {
    product: "Ly nhựa PP 500 ml",
    code: "CUP_PP",
    size: "500 ml",
    ranges: {
      1000: range(560, 1350, SOURCES.S4, SOURCES.S11, SOURCES.S12, SOURCES.S14),
      5000: range(530, 1350, SOURCES.S11, SOURCES.S12, SOURCES.S14),
      10000: range(503, 1100, SOURCES.S11b, SOURCES.S12),
    },
  },
  {
    product: "Túi kraft nâu 20 × 30 × 10 cm",
    code: "BAG_KRAFT_BROWN",
    size: "20 × 30 × 10 cm",
    ranges: {
      1000: range(3900, 5500, SOURCES.S18, SOURCES.S19),
      5000: null,
      10000: null,
    },
  },
];

/** Rows that have at least one cell backed by two sources; a row with none is not shown. */
export function shownMarketRows(rows: readonly MarketPriceRow[] = MARKET_PRICES): MarketPriceRow[] {
  return rows.filter((row) =>
    MARKET_QUANTITIES.some((quantity) => (row.ranges[quantity]?.sources.length ?? 0) >= 2),
  );
}

/** A cell's range, only when two sources or more stand behind it. */
export function shownRange(row: MarketPriceRow, quantity: MarketQuantity): MarketRange | null {
  const cell = row.ranges[quantity];
  return cell && cell.sources.length >= 2 ? cell : null;
}

/** Every page behind the shown cells, once each, in first-seen order. */
export function marketSources(rows: readonly MarketPriceRow[] = MARKET_PRICES): string[] {
  const seen = new Set<string>();
  for (const row of shownMarketRows(rows)) {
    for (const quantity of MARKET_QUANTITIES) {
      for (const source of shownRange(row, quantity)?.sources ?? []) seen.add(source);
    }
  }
  return [...seen];
}

/** Where a price scale ends, and how far apart its marks are: the dearest range of these rows, rounded up. */
export function scaleOf(rows: readonly MarketPriceRow[]): { end: number; marks: number[] } {
  const highest = Math.max(
    0,
    ...rows.flatMap((row) => MARKET_QUANTITIES.map((each) => shownRange(row, each)?.high ?? 0)),
  );
  const end = Math.ceil(highest / 100) * 100;
  const step = end > 2000 ? 2000 : 500;
  return {
    end,
    marks: Array.from({ length: Math.floor(end / step) + 1 }, (_, index) => index * step),
  };
}

const dong = new Intl.NumberFormat("vi-VN");

export function formatRange(cell: MarketRange): string {
  return `${dong.format(cell.low)} – ${dong.format(cell.high)}`;
}
