import { formatNumber } from "@/lib/format/number";

import type { CatalogAttribute, CatalogGallery, CatalogVariantDetail, GalleryImage } from "./types";

/** Gallery order is the BE's `sortOrder`; the primary image leads when none is chosen. */
export function sortedImages(gallery: CatalogGallery | undefined): GalleryImage[] {
  return [...(gallery?.images ?? [])].sort(
    (a, b) => Number(b.primary) - Number(a.primary) || a.sortOrder - b.sortOrder,
  );
}

/* ── Product page: description and descriptive attributes (BE #493, ADR-0013) ── */

/** As many characters as still read as one sentence under a name. */
const LEAD_LENGTH = 180;

/**
 * Where a description's HTML belongs on the page: one short paragraph goes under the name, anything longer or with a
 * structure of its own into a part of the page; null when it shows nothing (the editor writes "<p></p>" for an emptied
 * one).
 */
export function descriptionPlace(html: string | null | undefined): "lead" | "section" | null {
  if (!html) return null;
  if (/<img\b/i.test(html)) return "section";
  const text = html.replace(/<[^>]*>/g, "").trim();
  if (!text) return null;
  const paragraphs = html.match(/<p\b/gi)?.length ?? 1;
  const plain = !/<(?:h\d|ul|ol|li|pre|blockquote|hr|br)\b/i.test(html) && !text.includes("\n");
  return plain && paragraphs === 1 && text.length <= LEAD_LENGTH ? "lead" : "section";
}

export interface ProductFact {
  label: string;
  value: string;
}

/**
 * Brand of the product, and the descriptive attributes of this variant (BE #493, ADR-0013). The values are the variant's
 * own, not its product's (kltn-docs 13 chốt lại 2026-12-04): two variants of one cup may show different specs, and an
 * attribute the variant has no value for is not sent. Each shows only when the BE sends it; none for an older BE.
 * Products have no category any more (kltn-docs open-questions A12).
 */
export function factsOf({
  brand,
  attributes,
}: Pick<CatalogVariantDetail, "brand" | "attributes">): ProductFact[] {
  return [
    ...(brand ? [{ label: "Thương hiệu", value: brand.name }] : []),
    ...(attributes ?? [])
      .map((attribute) => ({ label: attribute.name, value: attributeText(attribute) }))
      .filter(({ value }) => value !== ""),
  ];
}

const wordsOf = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\d]+/u)
    .filter(Boolean);

/** The facts the variant's own name does not say: "Giấy" and "2 lớp" under "Ly giấy 2 lớp 8oz" tell nothing. */
export function untoldFacts(facts: readonly ProductFact[], title: string): ProductFact[] {
  const told = new Set(wordsOf(title));
  return facts.filter(({ value }) => !wordsOf(value).every((word) => told.has(word)));
}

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
