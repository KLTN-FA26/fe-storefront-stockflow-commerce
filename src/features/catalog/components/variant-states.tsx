"use client";

import Link from "next/link";

import { cta } from "@/components/storefront/cta";
import { DeskBack, DeskCover } from "@/components/storefront/desk/desk-page";
import { STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";

import { useCatalogAlternatives, useMayDesign } from "../queries";
import { CatalogCover } from "./catalog-cover";
import { catalogBody } from "./catalog-states";
import { GoodsShelf } from "./goods-shelf";
import { KindDoors } from "./kind-doors";
import { productSide, wordSide } from "./variant-cover";

const bone = "bg-ink-primary/10 rounded-[var(--r-sm)]";

/** The page while its variant is read: the same cover, with nothing on it yet. */
export function VariantLoading() {
  return (
    <div data-full="">
      <DeskCover tone="ochre" aside={<div className={cn("bg-ink-primary/10", productSide)} />}>
        <div className={wordSide}>
          <DeskBack href={STORE_ROUTES.catalog.list}>Danh mục đặt in</DeskBack>
          <div
            role="status"
            aria-label="Đang tải sản phẩm"
            className="flex flex-1 animate-pulse flex-col motion-reduce:animate-none"
          >
            <div className="my-auto space-y-6 pb-4">
              <div className={cn(bone, "h-14 w-4/5")} />
              <div className={cn(bone, "h-7 w-3/5")} />
              <div className={cn(bone, "size-24")} />
              <div className={cn(bone, "h-13 w-44")} />
            </div>
          </div>
        </div>
      </DeskCover>
    </div>
  );
}

/**
 * A variant no longer on the storefront - taken off, blocked, obsolete, or its product hidden (kltn-docs 13 Q8):
 * "no longer available", with the other variants of its product still on the storefront. With none left, no suggestion;
 * a failed suggestion call shows none either, the page itself still says what happened.
 */
export function VariantUnavailable({ slug }: { slug: string }) {
  const alternatives = useCatalogAlternatives(slug);
  const cards = alternatives.data ?? [];
  const mayDesign = useMayDesign(cards.length > 0);
  return (
    <div data-full="">
      <CatalogCover
        title="Sản phẩm không còn khả dụng"
        action={
          <Link href={STORE_ROUTES.catalog.list} className={cta({ size: "screen" })}>
            Xem các sản phẩm khác
          </Link>
        }
      >
        <p>Quy cách này đã ngừng bán hoặc đường dẫn không đúng.</p>
      </CatalogCover>
      <div className={catalogBody}>
        {cards.length > 0 ? (
          <GoodsShelf
            id="alternatives"
            title="Quy cách khác của sản phẩm này"
            variants={cards}
            mayDesign={mayDesign}
          />
        ) : null}
        {/* Nothing left of its product: the way on is the goods by their kinds. */}
        {alternatives.isFetched && cards.length === 0 ? <KindDoors /> : null}
      </div>
    </div>
  );
}
