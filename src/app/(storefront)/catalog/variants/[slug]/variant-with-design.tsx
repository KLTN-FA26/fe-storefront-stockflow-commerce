"use client";

import { VariantDetailScreen, type VariantPrint } from "@/features/catalog";
import { DesignEntry, usePrintConfig } from "@/features/product-design";
import { PRINT_TERMS_NOTE } from "@/features/site-info/print-terms-note";
import { usePrintFacts } from "@/features/site-info/queries";
import { minimumRows } from "@/features/site-info/selectors";

import type { ReactNode } from "react";

/** The print methods the variant's template offers (design feature), with their figures from the print facts. */
function WithPrint({
  variantSlug,
  draw,
}: {
  variantSlug: string;
  draw: (print: VariantPrint) => ReactNode;
}) {
  const { data: config } = usePrintConfig(variantSlug, true);
  const { data: facts } = usePrintFacts();
  const codes = new Set(config?.printOptions.map((option) => option.methodCode));
  const terms = minimumRows(facts, codes);
  if (terms.length === 0) return null;
  const least = (facts?.methods ?? [])
    .filter(({ code }) => codes.has(code))
    .flatMap(({ minOrderQuantity }) => minOrderQuantity ?? []);
  return draw({
    terms,
    least: least.length > 0 ? Math.min(...least) : null,
    note: PRINT_TERMS_NOTE,
  });
}

/**
 * The variant page composes the design feature's actions and the print facts into the catalog screen. A render prop
 * cannot cross from a Server Component, so this small client module holds it. The catalog screen asks for them only for a
 * customizable product.
 */
export function VariantWithDesign({ slug }: { slug: string }) {
  return (
    <VariantDetailScreen
      slug={slug}
      renderDesignEntry={(variant) => (
        <DesignEntry variantSlug={variant.slug} variantId={variant.variantId} />
      )}
      withPrint={(variant, draw) => <WithPrint variantSlug={variant.slug} draw={draw} />}
    />
  );
}
