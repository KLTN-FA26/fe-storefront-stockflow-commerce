"use client";

import type { ReactNode } from "react";

import { DesignNowButton } from "@/features/product-design";
import { CardActionContext } from "@/components/storefront/product-card";

/** "Thiết kế ngay" on a variant's card: it asks for the project first (docs 12 BR-23). */
const designNow = (slug: string) => (
  <DesignNowButton
    variantSlug={slug}
    className="min-h-10 w-full rounded-[var(--r-md)] px-2 text-xs sm:text-sm"
  >
    Thiết kế ngay
  </DesignNowButton>
);

/** The storefront's cards get their design button here: the catalogue does not know the design feature. */
export function CardDesignAction({ children }: { children: ReactNode }) {
  return <CardActionContext.Provider value={designNow}>{children}</CardActionContext.Provider>;
}
