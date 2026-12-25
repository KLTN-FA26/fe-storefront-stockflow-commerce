import { bySize, goodsSize } from "@/lib/catalog/goods-words";
import { variantLabel } from "@/lib/catalog/variant-label";

import type { CatalogSibling, CatalogVariantDetail } from "./types";

/** A way from the variant shown to another of its product, by the one thing that sets them apart. */
export interface SiblingChoice {
  label: string;
  /** The variant the choice opens; the one shown for the choice it already is. */
  sibling: CatalogSibling;
  current: boolean;
}

export interface SiblingAxis {
  name: string;
  choices: SiblingChoice[];
}

const valueOn = (sibling: CatalogSibling, axisCode: string) =>
  sibling.options?.find((option) => option.axisCode === axisCode);

/** In how many of its other options a sibling is like the one shown. */
const likeness = (sibling: CatalogSibling, shown: CatalogSibling) =>
  (sibling.options ?? []).filter(
    ({ axisCode, valueCode }) => valueOn(shown, axisCode)?.valueCode === valueCode,
  ).length;

/** Siblings without axes (an older BE, a product without any): by size where that tells them apart, else by name. */
function plainAxis(
  siblings: readonly CatalogSibling[],
  shown: CatalogSibling,
  productName: string,
): SiblingAxis {
  const sizes = new Map(siblings.map((one) => [one, goodsSize(one.name ?? "", one.sku)]));
  const told = new Set(sizes.values());
  const bySizes = !told.has(null) && told.size === siblings.length;
  const choices = siblings.map((sibling) => ({
    label: bySizes ? sizes.get(sibling)! : variantLabel(sibling, productName),
    sibling,
    current: sibling === shown,
  }));
  return bySizes
    ? { name: "Cỡ", choices: choices.sort((a, b) => bySize(a.label, b.label)) }
    : { name: "Quy cách", choices };
}

/**
 * The variants of the product, axis by axis ("Dung tích", then "Màu"), each choice a page of its own (kltn-docs 13
 * BR-19): the variant that has the value and is otherwise most like the one shown. Empty for a product with one variant;
 * an axis they are all alike on is left out.
 */
export function siblingAxes({
  siblings,
  slug,
  productName,
}: Pick<CatalogVariantDetail, "siblings" | "slug" | "productName">): SiblingAxis[] {
  const shown = siblings.find((one) => one.slug === slug);
  if (!shown || siblings.length < 2) return [];
  const axes = shown.options ?? [];
  const alike = siblings.every(
    (one) =>
      one.options?.length === axes.length && axes.every(({ axisCode }) => valueOn(one, axisCode)),
  );
  if (axes.length === 0 || !alike) return [plainAxis(siblings, shown, productName)];
  return axes.flatMap(({ axisCode, axisName, valueCode: shownValue }) => {
    const labels = new Map(
      siblings.map((one) => {
        const { valueCode, label } = valueOn(one, axisCode)!;
        return [valueCode, label];
      }),
    );
    if (labels.size < 2) return [];
    const choices = [...labels].map(([valueCode, label]) => {
      const [nearest] = siblings
        .filter((one) => valueOn(one, axisCode)?.valueCode === valueCode)
        .sort((a, b) => likeness(b, shown) - likeness(a, shown));
      const current = valueCode === shownValue;
      return { label, sibling: current ? shown : nearest!, current };
    });
    // The BE sends the variants by their codes, where 16 oz stands before 8 oz; words without a size keep their order.
    const inOrder = choices.sort((a, b) => bySize(goodsSize(a.label), goodsSize(b.label)));
    return [{ name: axisName, choices: inOrder }];
  });
}
