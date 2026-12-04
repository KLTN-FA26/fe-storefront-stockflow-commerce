import { normalizeSku } from "@/lib/catalog/schemas";
import { formatNumber } from "@/lib/format/number";

import type { CatalogAttribute, CatalogGallery, GalleryImage } from "./types";

/** Gallery order is the BE's `sortOrder`; the primary image leads when none is chosen. */
export function sortedImages(gallery: CatalogGallery | undefined): GalleryImage[] {
  return [...(gallery?.images ?? [])].sort(
    (a, b) => Number(b.primary) - Number(a.primary) || a.sortOrder - b.sortOrder,
  );
}

/** The picture for a SKU when the gallery has one, else the primary image. */
export function imageFor(
  gallery: CatalogGallery | undefined,
  sku?: string,
): GalleryImage | undefined {
  const images = sortedImages(gallery);
  const wanted = sku ? normalizeSku(sku) : undefined;
  return (
    (wanted && images.find((image) => image.sku && normalizeSku(image.sku) === wanted)) || images[0]
  );
}

/* ── Product page: descriptive attributes (BE #493, ADR-0013) ── */

/** A descriptive attribute as one line of text, by its data type; "" when it holds nothing. */
export function attributeText(attribute: CatalogAttribute): string {
  if (attribute.values?.length) return attribute.values.join(", ");
  if (attribute.text) return attribute.text;
  if (attribute.number !== null && attribute.number !== undefined) {
    const number = formatNumber(attribute.number);
    return attribute.unit ? `${number} ${attribute.unit}` : number;
  }
  if (attribute.bool !== null && attribute.bool !== undefined)
    return attribute.bool ? "Có" : "Không";
  return "";
}

/** Every product on the storefront is printed to the customer's design (01 BR-19): each card says so. */
export const DESIGNABLE_BADGE = "Thiết kế được";
