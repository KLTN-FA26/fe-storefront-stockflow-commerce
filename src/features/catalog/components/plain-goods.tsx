"use client";

import Link from "next/link";
import { useContext } from "react";

import { CardActionContext } from "@/components/storefront/card-action-context";
import { STORE_ROUTES } from "@/constants";
import { goodsTitle } from "@/lib/catalog/goods-words";

import type { CatalogVariantCard } from "../types";

/**
 * Goods we have no picture of, lids and boxes among them: their names in lines. The one carton that stands in for them
 * elsewhere would fill a whole shelf with itself here.
 */
export function PlainGoods({
  variants,
  mayDesign,
  label,
}: {
  variants: readonly CatalogVariantCard[];
  mayDesign: (slug: string) => boolean | undefined;
  label: string;
}) {
  const renderAction = useContext(CardActionContext);
  return (
    <ul aria-label={label}>
      {variants.map((variant) => {
        const title = goodsTitle(variant.title, variant.sku);
        return (
          <li
            key={variant.slug}
            className="border-border-default flex flex-wrap items-center justify-between gap-x-6 border-t py-3.5"
          >
            <Link
              href={STORE_ROUTES.catalog.detail(variant.slug)}
              className="text-sub inline-flex min-h-11 min-w-0 flex-1 items-center font-semibold underline-offset-4 hover:underline"
            >
              {title}
            </Link>
            {/* Not before it is known: a lid that offers a design for a moment takes it back. */}
            {(mayDesign(variant.slug) && renderAction?.(variant.slug)) || (
              <Link
                href={STORE_ROUTES.chat.about("VARIANT", variant.variantId)}
                aria-label={`Hỏi báo giá ${title}`}
                className="text-note inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
              >
                Hỏi báo giá
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
