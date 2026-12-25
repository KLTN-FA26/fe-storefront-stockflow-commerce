import { kindIdOf, type CatalogPrint } from "@/features/catalog";

import type { PrintFacts } from "@/features/site-info";

/** The print configuration (site-info feature) as the catalogue shows it: by its own kinds of goods. */
export function catalogPrintOf({ productTypes, methods }: PrintFacts): CatalogPrint {
  const kinds = new Map(
    productTypes.map(({ code, name }) => [code, kindIdOf({ sku: code, title: name })]),
  );
  const byKind: Partial<Record<ReturnType<typeof kindIdOf>, string[]>> = {};
  for (const { name, offers } of methods) {
    const printed = new Set(offers.map(({ productTypeCode }) => kinds.get(productTypeCode)));
    for (const kind of printed) if (kind) (byKind[kind] ??= []).push(name);
  }
  const minimums = methods.flatMap(({ minOrderQuantity }) => minOrderQuantity ?? []);
  return { least: minimums.length > 0 ? Math.min(...minimums) : null, methods: byKind };
}
