import {
  MARKET_REFERENCE_PRICES,
  type MarketArticle,
  type MarketReferencePrice,
} from "@/constants/market-reference-prices";

import { attributeText } from "./selectors";
import type { CatalogVariantDetail } from "./types";

/** ml as cup sellers name the same sizes in oz. */
const OZ_TO_ML: Readonly<Record<number, number>> = { 12: 360, 16: 500, 22: 700 };
const ML_TO_OZ: Readonly<Record<number, number>> = { 270: 9, 360: 12, 500: 16, 700: 22 };

const numberOf = (raw: string) => Number(raw.replace(",", "."));

/**
 * What the variant is, read from its own words (title, product name, attributes): a white paper cup, a PET or PP cup,
 * or a brown kraft bag, with its size. Null for anything the market table has no row for - a kraft or double-wall
 * cup, a white kraft bag, a size not named - so the page shows nothing rather than another article's prices.
 */
export function marketArticleOf(
  variant: Pick<CatalogVariantDetail, "title" | "productName" | "attributes">,
): MarketArticle | null {
  const words = [
    variant.title,
    variant.productName,
    ...(variant.attributes ?? []).map(
      (attribute) => `${attribute.name} ${attributeText(attribute)}`,
    ),
  ]
    .join(" · ")
    .toLowerCase();
  const oz = /(\d+(?:[.,]\d)?)\s*oz\b/.exec(words)?.[1];
  const ml = /(\d{3})\s*ml\b/.exec(words)?.[1];
  const ozSize = oz ? numberOf(oz) : ml ? ML_TO_OZ[Number(ml)] : undefined;
  const mlSize = ml ? Number(ml) : oz ? OZ_TO_ML[numberOf(oz)] : undefined;

  if (/\btúi\b/.test(words)) {
    if (!words.includes("kraft") || words.includes("trắng")) return null;
    const size = /(\d+)\s*[x×]\s*(\d+)\s*[x×]\s*(\d+)/.exec(words);
    return size ? { kind: "KRAFT_BAG_BROWN", sizeCm: `${size[1]}x${size[2]}x${size[3]}` } : null;
  }
  if (!/\b(ly|cốc)\b/.test(words)) return null;
  if (/2 lớp|hai lớp|double/.test(words) || words.includes("kraft")) return null;
  if (/\bpet\b/.test(words)) return mlSize ? { kind: "PET_CUP", ml: mlSize } : null;
  // One with a round base is another article, and dearer.
  if (/đáy (bầu|bo tròn)/.test(words)) return null;
  if (/\bpp\b/.test(words)) return mlSize ? { kind: "PP_CUP", ml: mlSize } : null;
  if (words.includes("giấy")) return ozSize ? { kind: "PAPER_CUP", oz: ozSize } : null;
  return null;
}

const sameArticle = (a: MarketArticle, b: MarketArticle) => JSON.stringify(a) === JSON.stringify(b);

/** The market row for the variant, or null when it has none (no row, or fewer than two sources). */
export function marketPriceOf(
  variant: Pick<CatalogVariantDetail, "title" | "productName" | "attributes">,
): MarketReferencePrice | null {
  const article = marketArticleOf(variant);
  return article
    ? (MARKET_REFERENCE_PRICES.find((row) => sameArticle(row.article, article)) ?? null)
    : null;
}
