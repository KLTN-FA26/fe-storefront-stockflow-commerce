"use client";

import { CatalogScreen } from "@/features/catalog";
// From its own file, not the feature's index, which would bring the whole design tool with it.
import { DesignNowButton } from "@/features/product-design/components/design-now-button";
import { usePrintFacts } from "@/features/site-info/queries";

import { catalogPrintOf } from "./catalog-print";

/** The one action of the stage: a design of the size that stands picked there. */
const designNow = (slug: string) => (
  <DesignNowButton variantSlug={slug} size="screen">
    Thiết kế ngay
  </DesignNowButton>
);

/** The catalogue with what the print configuration says of its goods; without it while it is read, or cannot be. */
export function CatalogWithFacts() {
  const { data } = usePrintFacts();
  return <CatalogScreen print={data ? catalogPrintOf(data) : undefined} renderDesign={designNow} />;
}
