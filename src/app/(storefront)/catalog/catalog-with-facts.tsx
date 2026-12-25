"use client";

import { CatalogScreen } from "@/features/catalog";
import { usePrintFacts } from "@/features/site-info/queries";

import { catalogPrintOf } from "./catalog-print";

/** The catalogue with what the print configuration says of its goods; without it while it is read, or cannot be. */
export function CatalogWithFacts() {
  const { data } = usePrintFacts();
  return <CatalogScreen print={data ? catalogPrintOf(data) : undefined} />;
}
