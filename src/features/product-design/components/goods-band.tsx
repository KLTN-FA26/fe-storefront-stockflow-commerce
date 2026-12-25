import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { ProductPane } from "@/components/storefront/product-card";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

import { BARE_GOODS, designPanes, goodsOf, inShowOrder } from "./project-goods";

import type { Design } from "../types";

/** As many as stand side by side and are still large; past them the last says how many more there are. */
const SHOWN = 4;

const band = "flex gap-1.5 overflow-hidden rounded-[var(--r-md)]";

type Shown = Pick<Design, "id" | "name" | "status" | "previewUrl" | "product" | "variant">;

/** A project's goods side by side, each on the ground of its kind; bare ones where nothing is designed yet. */
export function GoodsBand({
  designs,
  count,
  named = false,
  sizes,
  className,
}: {
  /** Undefined while they are read. */
  designs: readonly Shown[] | undefined;
  /** How many designs the project holds (`designCount`). */
  count: number;
  /** The bare goods of an empty project are called by name: they are what it can begin with. */
  named?: boolean;
  sizes: string;
  /** Its height. */
  className: string;
}) {
  if (count === 0) {
    return (
      <span className={cn(band, className)}>
        {BARE_GOODS.slice(0, SHOWN).map((name) => (
          <ProductPane key={name} said={[name]} sizes={sizes} className="min-w-0 flex-1">
            {named ? (
              // On its window, as the catalogue writes a size: goods to choose from, not designs. Not on a phone, where
              // four in a row have no room for their names.
              <span className="text-note absolute inset-x-3 top-2.5 hidden leading-snug font-semibold text-pretty sm:block">
                {name}
              </span>
            ) : null}
          </ProductPane>
        ))}
      </span>
    );
  }
  const more = count - SHOWN;
  return (
    <span className={cn(band, designPanes, className)}>
      {designs
        ? inShowOrder(designs)
            .slice(0, SHOWN)
            .map((design, index) => (
              <span key={design.id} className="@container relative min-w-0 flex-1">
                <GoodsPicture
                  {...goodsOf(design)}
                  alt={design.name}
                  sizes={sizes}
                  tall={0.84}
                  rise={0.07}
                  className="h-full"
                />
                {more > 0 && index === SHOWN - 1 ? (
                  // Where a window is too narrow for one line of it, the count beside the project's name does.
                  <span className="bg-bg-surface text-note absolute right-2 bottom-2 rounded-[var(--r-sm)] px-2 py-0.5 font-semibold whitespace-nowrap tabular-nums @max-[8rem]:hidden">
                    và {formatNumber(more)} bản nữa
                  </span>
                ) : null}
              </span>
            ))
        : Array.from({ length: Math.min(count, SHOWN) }, (_, index) => (
            <span
              key={index}
              className="bg-bg-muted min-w-0 flex-1 animate-pulse motion-reduce:animate-none"
            />
          ))}
    </span>
  );
}
