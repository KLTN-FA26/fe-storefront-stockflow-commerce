/**
 * Prices other printers publish for printed cups and bags, read on their own pages on 22/12/2026
 * (rescope-handoff/plans/ban-hang-2026-12-21/GIA-THAM-KHAO-THI-TRUONG.md §5.1). They are NOT this company's prices:
 * the back end has no public reference price (HOP-DONG-API-B §B4), and an order's price is the one Sales quote for
 * its design and quantity. Only rows with at least two independent sources at that quantity are kept; a cell with
 * one source is left out. Đồng per piece, printed (cup or bag plus the logo). This file is the one copy of these
 * figures: a page that shows them imports it.
 */

/** What a variant must be to show a row: the kind of article and its size, as its title or attributes say it. */
export type MarketArticle =
  | { kind: "PAPER_CUP"; oz: number }
  | { kind: "PET_CUP"; ml: number }
  | { kind: "PP_CUP"; ml: number }
  | { kind: "KRAFT_BAG_BROWN"; sizeCm: string };

export interface MarketPriceTier {
  /** Pieces ordered. */
  quantity: number;
  min: number;
  max: number;
}

export interface MarketReferencePrice {
  article: MarketArticle;
  /** What the row is, as the customer reads it. */
  label: string;
  tiers: readonly MarketPriceTier[];
}

/** The day the pages were read. */
export const MARKET_PRICES_READ_ON = "22/12/2026";

export const MARKET_REFERENCE_PRICES: readonly MarketReferencePrice[] = [
  {
    // https://lygiaythanhtam.com/ (S1), https://inbimi.com/in-ly-giay (S2); 10.000 also https://lynhuabinhminh.com/in-ly-giay/ (S6)
    article: { kind: "PAPER_CUP", oz: 4 },
    label: "Ly giấy 4oz",
    tiers: [
      { quantity: 1000, min: 920, max: 1100 },
      { quantity: 5000, min: 670, max: 700 },
      { quantity: 10000, min: 640, max: 758 },
    ],
  },
  {
    // 1.000: https://lygiaythanhtam.com/ (S1), https://inbimi.com/in-ly-giay (S2), https://giaytoongquamico.com/in-ly-giay-theo-yeu-cau (S5); 5.000/10.000: S1, S2
    article: { kind: "PAPER_CUP", oz: 6.5 },
    label: "Ly giấy 6.5oz",
    tiers: [
      { quantity: 1000, min: 530, max: 1170 },
      { quantity: 5000, min: 740, max: 770 },
      { quantity: 10000, min: 710, max: 750 },
    ],
  },
  {
    // https://inbimi.com/in-ly-giay (S2), https://hkprint.vn/ly-giay-1-lop-in-theo-yeu-cau (S8), https://inlythanhtien.com/in-ly-giay/ (S15); 10.000 also https://lynhuabinhminh.com/in-ly-giay/ (S6)
    article: { kind: "PAPER_CUP", oz: 8 },
    label: "Ly giấy 8oz",
    tiers: [
      { quantity: 1000, min: 700, max: 1050 },
      { quantity: 5000, min: 550, max: 850 },
      { quantity: 10000, min: 500, max: 940 },
    ],
  },
  {
    // https://lygiaythanhtam.com/ (S1), https://inbimi.com/in-ly-giay (S2), https://innhanhmientrung.com/bang-gia-in-ly-nhua-ly-giay-tai-in-nhanh-mien-trung/ (S4, 1.000), https://lynhuabinhminh.com/in-ly-giay/ (S6, 10.000), https://inlythanhtien.com/in-ly-giay/ (S15); https://inantao.com/ (S3) left out: below the blank cup's price
    article: { kind: "PAPER_CUP", oz: 9 },
    label: "Ly giấy 9oz",
    tiers: [
      { quantity: 1000, min: 620, max: 1360 },
      { quantity: 5000, min: 550, max: 960 },
      { quantity: 10000, min: 500, max: 1330 },
    ],
  },
  {
    // https://lygiaythanhtam.com/ (S1), https://inbimi.com/in-ly-giay (S2), https://innhanhmientrung.com/bang-gia-in-ly-nhua-ly-giay-tai-in-nhanh-mien-trung/ (S4), https://giaytoongquamico.com/in-ly-giay-theo-yeu-cau (S5), https://lynhuabinhminh.com/in-ly-giay/ (S6), https://hkprint.vn/ly-giay-1-lop-in-theo-yeu-cau (S8), https://inlythanhtien.com/in-ly-giay/ (S15); S3 left out
    article: { kind: "PAPER_CUP", oz: 12 },
    label: "Ly giấy 12oz",
    tiers: [
      { quantity: 1000, min: 730, max: 1400 },
      { quantity: 5000, min: 859, max: 1330 },
      { quantity: 10000, min: 800, max: 1440 },
    ],
  },
  {
    // https://lygiaythanhtam.com/ (S1), https://inbimi.com/in-ly-giay (S2), https://innhanhmientrung.com/bang-gia-in-ly-nhua-ly-giay-tai-in-nhanh-mien-trung/ (S4), https://lynhuabinhminh.com/in-ly-giay/ (S6), https://hkprint.vn/ly-giay-1-lop-in-theo-yeu-cau (S8), https://inlythanhtien.com/in-ly-giay/ (S15); S3 left out
    article: { kind: "PAPER_CUP", oz: 16 },
    label: "Ly giấy 16oz",
    tiers: [
      { quantity: 1000, min: 760, max: 1530 },
      { quantity: 5000, min: 900, max: 1360 },
      { quantity: 10000, min: 800, max: 1490 },
    ],
  },
  {
    // as 16oz: https://lygiaythanhtam.com/ (S1), https://inbimi.com/in-ly-giay (S2), https://innhanhmientrung.com/bang-gia-in-ly-nhua-ly-giay-tai-in-nhanh-mien-trung/ (S4), https://lynhuabinhminh.com/in-ly-giay/ (S6), https://hkprint.vn/ly-giay-1-lop-in-theo-yeu-cau (S8), https://inlythanhtien.com/in-ly-giay/ (S15); S3 left out
    article: { kind: "PAPER_CUP", oz: 22 },
    label: "Ly giấy 22oz",
    tiers: [
      { quantity: 1000, min: 1050, max: 1730 },
      { quantity: 5000, min: 900, max: 1500 },
      { quantity: 10000, min: 800, max: 1730 },
    ],
  },
  {
    // https://innhanhmientrung.com/bang-gia-in-ly-nhua-ly-giay-tai-in-nhanh-mien-trung/ (S4), https://mayinluaa3.com/gia-in-ly-nhua-bang-gia-chi-tiet-2024/ (S12), https://hunufa.vn/in-ly-nhua-in-coc-nhua (S14)
    article: { kind: "PET_CUP", ml: 360 },
    label: "Ly nhựa PET 360ml (12oz)",
    tiers: [
      { quantity: 1000, min: 700, max: 1200 },
      { quantity: 5000, min: 670, max: 1200 },
    ],
  },
  {
    // https://innhanhmientrung.com/bang-gia-in-ly-nhua-ly-giay-tai-in-nhanh-mien-trung/ (S4), https://mayinluaa3.com/gia-in-ly-nhua-bang-gia-chi-tiet-2024/ (S12), https://hunufa.vn/in-ly-nhua-in-coc-nhua (S14)
    article: { kind: "PET_CUP", ml: 500 },
    label: "Ly nhựa PET 500ml (16oz)",
    tiers: [
      { quantity: 1000, min: 780, max: 1350 },
      { quantity: 5000, min: 750, max: 1350 },
    ],
  },
  {
    // https://mayinluaa3.com/gia-in-ly-nhua-bang-gia-chi-tiet-2024/ (S12), https://hunufa.vn/in-ly-nhua-in-coc-nhua (S14)
    article: { kind: "PET_CUP", ml: 700 },
    label: "Ly nhựa PET 700ml (22oz)",
    tiers: [
      { quantity: 1000, min: 1250, max: 1550 },
      { quantity: 5000, min: 1220, max: 1550 },
    ],
  },
  {
    // 1.000: https://innhanhmientrung.com/bang-gia-in-ly-nhua-ly-giay-tai-in-nhanh-mien-trung/ (S4), https://inlynhua.org/gia/ (S11), https://mayinluaa3.com/gia-in-ly-nhua-bang-gia-chi-tiet-2024/ (S12), https://hunufa.vn/in-ly-nhua-in-coc-nhua (S14); 5.000: S11, S12, S14; 10.000: https://inbimi.com/in-ly-nhua/ (S11b), S12
    article: { kind: "PP_CUP", ml: 360 },
    label: "Ly nhựa PP 360ml",
    tiers: [
      { quantity: 1000, min: 550, max: 1200 },
      { quantity: 5000, min: 510, max: 1200 },
      { quantity: 10000, min: 480, max: 950 },
    ],
  },
  {
    // as PP 360ml: S4, https://inlynhua.org/gia/ (S11), https://mayinluaa3.com/gia-in-ly-nhua-bang-gia-chi-tiet-2024/ (S12), https://hunufa.vn/in-ly-nhua-in-coc-nhua (S14), https://inbimi.com/in-ly-nhua/ (S11b)
    article: { kind: "PP_CUP", ml: 500 },
    label: "Ly nhựa PP 500ml",
    tiers: [
      { quantity: 1000, min: 560, max: 1350 },
      { quantity: 5000, min: 530, max: 1350 },
      { quantity: 10000, min: 503, max: 1100 },
    ],
  },
  {
    // as PP 360ml: S4, https://inlynhua.org/gia/ (S11), https://mayinluaa3.com/gia-in-ly-nhua-bang-gia-chi-tiet-2024/ (S12), https://hunufa.vn/in-ly-nhua-in-coc-nhua (S14), https://inbimi.com/in-ly-nhua/ (S11b)
    article: { kind: "PP_CUP", ml: 700 },
    label: "Ly nhựa PP 700ml",
    tiers: [
      { quantity: 1000, min: 720, max: 1550 },
      { quantity: 5000, min: 631, max: 1550 },
      { quantity: 10000, min: 601, max: 1300 },
    ],
  },
  {
    // https://invinhtri.vn/san-pham/in-tui-giay-kraft/ (S18, 5.500), https://inbacviet.com.vn/sanpham/in-tui-giay-kraft-gia-re-tai-ha-noi/ (S19, "từ 3.900")
    article: { kind: "KRAFT_BAG_BROWN", sizeCm: "20x30x10" },
    label: "Túi kraft nâu 20x30x10 cm",
    tiers: [{ quantity: 1000, min: 3900, max: 5500 }],
  },
];
