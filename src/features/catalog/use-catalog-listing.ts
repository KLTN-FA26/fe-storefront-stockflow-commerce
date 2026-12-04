import { useMemo } from "react";

import { useCatalogVariants } from "./queries";
import type { CatalogListParams, CatalogVariantCard } from "./types";

export interface CatalogListingItem {
  card: CatalogVariantCard;
  imageUrl?: string | undefined;
  imageAlt?: string | undefined;
}

/**
 * The catalogue page with what a card needs, in one call: a card is one variant on the storefront (kltn-docs 13 chốt
 * lại 2026-12-02, BR-19) and carries its lead image. A variant has no stock (13 BR-11), so nothing about stock is asked.
 */
export function useCatalogListing(params: CatalogListParams, enabled: boolean) {
  const page = useCatalogVariants(params, enabled);
  const items = useMemo<CatalogListingItem[]>(
    () =>
      (page.data?.items ?? []).map((card) => ({
        card,
        imageUrl: card.primaryImageUrl ?? undefined,
        imageAlt: card.title,
      })),
    [page.data],
  );
  return { page, items };
}
