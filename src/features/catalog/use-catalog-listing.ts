import { useMemo } from "react";

import { isProductNotFound } from "./errors";
import { hasCardFields, useCardDetails, useCatalogPage } from "./queries";
import { imageFor } from "./selectors";
import type { CatalogCard, CatalogListParams } from "./types";

export interface CatalogListingItem {
  card: CatalogCard;
  imageUrl?: string | undefined;
  imageAlt?: string | undefined;
  /** The detail answered 404: the product was unpublished after the list was built. */
  unavailable: boolean;
}

/**
 * The catalogue page with what a card needs: one list call. The list row carries `primaryImageUrl`
 * and `skus`, so a card makes no detail or gallery call of its own. A row without them (an older BE)
 * falls back to reading its detail and gallery, the same queries the product page uses, so opening
 * one is free. A variant (quy cách) has no stock (kltn-docs 13 BR-11; chốt lại 2026-12-02: only a
 * customer's own SKU has an indicator, shown with their designs), so the page asks nothing about stock.
 */
export function useCatalogListing(params: CatalogListParams, enabled: boolean) {
  const page = useCatalogPage(params, enabled);
  const cards = useMemo(() => page.data?.items ?? [], [page.data]);
  const fallback = useMemo(() => cards.filter((card) => !hasCardFields(card)), [cards]);
  const { products, galleries } = useCardDetails(fallback, enabled);

  const items = useMemo<CatalogListingItem[]>(() => {
    const slot = new Map(fallback.map((card, index) => [card.productId, index]));
    return cards.map((card) => {
      const index = slot.get(card.productId);
      const image = index === undefined ? undefined : imageFor(galleries[index]?.data);
      return {
        card,
        imageUrl: card.primaryImageUrl ?? image?.url,
        imageAlt: image?.altText ?? card.title,
        unavailable: index !== undefined && isProductNotFound(products[index]?.error),
      };
    });
  }, [cards, fallback, products, galleries]);

  return { page, items };
}
