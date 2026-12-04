"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { EmptyState } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/storefront/layout";
import { ProductGrid } from "@/components/storefront/product-grid";

import { useCatalogAlternatives } from "../queries";
import { DESIGNABLE_BADGE } from "../selectors";

/**
 * A variant no longer on the storefront - taken off, blocked, obsolete, or its product hidden (kltn-docs 13 Q8):
 * "no longer available", with the other variants of its product still on the storefront. With none left, no
 * suggestion; a failed suggestion call shows none either, the page itself still says what happened.
 */
export function VariantUnavailable({ slug }: { slug: string }) {
  const alternatives = useCatalogAlternatives(slug);
  const cards = alternatives.data ?? [];
  return (
    <div className="space-y-8">
      <EmptyState
        title="Sản phẩm không còn khả dụng"
        description="Quy cách này đã ngừng bán hoặc đường dẫn không đúng."
        action={
          <Button asChild className="min-h-11 rounded-[var(--r-md)] px-5">
            <Link href={STORE_ROUTES.catalog.list}>Xem các sản phẩm khác</Link>
          </Button>
        }
      />
      {cards.length > 0 ? (
        <Section title="Quy cách khác của sản phẩm này">
          <ProductGrid
            products={cards.map((card) => ({
              id: card.variantId,
              href: STORE_ROUTES.catalog.detail(card.slug),
              name: card.title,
              sku: card.sku,
              badge: DESIGNABLE_BADGE,
              actionKey: card.slug,
              imageSrc: card.primaryImageUrl ?? undefined,
              imageAlt: card.title,
            }))}
          />
        </Section>
      ) : null}
    </div>
  );
}
