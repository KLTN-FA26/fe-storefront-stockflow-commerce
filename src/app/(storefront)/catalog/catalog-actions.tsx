"use client";

import { CardActionContext } from "@/components/storefront/card-action-context";
// From its own file, not the feature's index, which would bring the whole design tool with it.
import { DesignNowButton } from "@/features/product-design/components/design-now-button";

import type { ReactNode } from "react";

/** "Thiết kế ngay" on a card asks for the project first (docs 12 BR-23). In quiet words: a page of cards has no one action. */
const designNow = (slug: string) => (
  <DesignNowButton variantSlug={slug} look="link">
    Thiết kế ngay
  </DesignNowButton>
);

/** The catalogue does not know the design feature: its pages give its cards their design button here. */
export function CatalogActions({ children }: { children: ReactNode }) {
  return <CardActionContext.Provider value={designNow}>{children}</CardActionContext.Provider>;
}
