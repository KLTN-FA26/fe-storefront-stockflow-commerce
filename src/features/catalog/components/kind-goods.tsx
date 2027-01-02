"use client";

import Link from "next/link";
import { useContext } from "react";

import { CardActionContext } from "@/components/storefront/card-action-context";
import { ProductPane } from "@/components/storefront/product-card";
import { STORE_ROUTES } from "@/constants";
import { goodsTitle } from "@/lib/catalog/goods-words";

import { sizesOf } from "../kinds";

import type { CatalogVariantCard } from "../types";

const GRID = "grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-5";
const PANE = "h-40 rounded-[var(--r-md)] lg:h-52";

/** Goods of one kind, every variant a card of its own under its whole name (owner, 02/01/2027), as its page says it. */
export function KindGoods({
  label,
  variants,
  mayDesign,
}: {
  label: string;
  variants: readonly CatalogVariantCard[];
  mayDesign: (slug: string) => boolean | undefined;
}) {
  const renderAction = useContext(CardActionContext);
  return (
    <ul aria-label={label} className={GRID}>
      {sizesOf(variants).map((one) => {
        const { slug, sku, title, variantId, primaryImageUrl } = one.card;
        const name = goodsTitle(title, sku);
        // Nothing in its name tells it from the others: its code does.
        const code = one.size || one.make ? null : sku;
        const whole = [name, code].filter(Boolean).join(" ");
        return (
          <li key={slug} className="flex flex-col">
            <Link
              href={STORE_ROUTES.catalog.detail(slug)}
              aria-label={whole}
              className="group block rounded-[var(--r-md)]"
            >
              <ProductPane
                said={[sku, title]}
                size={one.size}
                imageSrc={primaryImageUrl}
                sizes="(min-width: 64rem) 22vw, (min-width: 40rem) 32vw, 48vw"
                className={PANE}
              />
              <span className="text-sub mt-3 block leading-snug font-semibold tabular-nums underline-offset-4 group-hover:underline">
                {name}
              </span>
              {code ? <span className="text-note text-ink-secondary block">{code}</span> : null}
            </Link>
            {/* A group by the goods' name: "Thiết kế ngay" reads the same on every card. */}
            <div role="group" aria-label={whole} className="mt-auto">
              {(mayDesign(slug) !== false && renderAction?.(slug)) || (
                <Link
                  href={STORE_ROUTES.chat.about("VARIANT", variantId)}
                  aria-label={`Hỏi báo giá ${whole}`}
                  className="text-note inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                >
                  Hỏi báo giá
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Where they will stand, while they are read. */
export function KindGoodsSkeleton({ label = "Đang tải sản phẩm" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className={GRID}>
      {[0, 1, 2, 3].map((place) => (
        <div
          key={place}
          aria-hidden="true"
          className="animate-pulse motion-reduce:animate-none max-lg:nth-[n+3]:hidden"
        >
          <div className={`bg-bg-muted ${PANE}`} />
          <div className="bg-bg-muted mt-3 mb-3 h-11 w-3/5 rounded-[var(--r-sm)]" />
        </div>
      ))}
    </div>
  );
}

/** A product of the public page that is not on sale here yet: it is made to order by asking. */
export function NothingOfKind() {
  return (
    <p className="text-read">
      Danh mục chưa có cỡ nào của loại này.{" "}
      <Link
        href={STORE_ROUTES.chat.list}
        className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
      >
        Chat tư vấn
      </Link>{" "}
      để cho chúng tôi biết cỡ cần in.
    </p>
  );
}
