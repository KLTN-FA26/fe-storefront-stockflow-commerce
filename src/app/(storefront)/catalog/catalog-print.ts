import { printTypeOf, PRODUCTS } from "@/content/pages/products";

import type { CatalogPrint } from "@/features/catalog";
import type { PrintFacts } from "@/features/site-info";

/** The print configuration (site-info feature) as the catalogue shows it: by its own kinds of goods. */
export function catalogPrintOf({ methods }: PrintFacts): CatalogPrint {
  const least: CatalogPrint["least"] = {};
  for (const { code } of PRODUCTS.items) {
    const type = printTypeOf(code);
    const minimums = methods
      .filter(({ offers }) => offers.some(({ productTypeCode }) => productTypeCode === type))
      .flatMap(({ minOrderQuantity }) => minOrderQuantity ?? []);
    if (minimums.length > 0) least[code] = Math.min(...minimums);
  }
  return { least };
}
