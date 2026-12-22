import { cn } from "@/lib/cn";
import { QuoteLink, QUOTE_LABEL } from "@/components/storefront/quote-link";

import { productAlt, ProductFigure } from "./product-figure";
import { productAnchor } from "./product-lineup";

import type { ProductCode, ProductEntry } from "@/content/pages/products";
import type { ReactNode } from "react";

const LIGHT_BUTTON = "bg-stock-paper text-stock-ink hover:bg-stock-white";
const DARK_BUTTON = "bg-stock-ink text-stock-paper hover:bg-print-coffee";

/** The ground each product stands on: an ink or a stock of the palette its own material stands out from. */
const GROUNDS: Readonly<Record<ProductCode, { ground: string; button: string }>> = {
  CUP_PAPER_WHITE: { ground: "bg-stock-kraft text-stock-ink", button: DARK_BUTTON },
  CUP_KRAFT: { ground: "bg-stock-paper text-stock-ink", button: DARK_BUTTON },
  CUP_PET: { ground: "bg-print-indigo text-stock-paper", button: LIGHT_BUTTON },
  CUP_PP: { ground: "bg-stock-clear text-stock-ink", button: DARK_BUTTON },
  BAG_KRAFT_BROWN: { ground: "bg-print-coffee text-stock-paper", button: LIGHT_BUTTON },
  BAG_KRAFT_WHITE: { ground: "bg-ground-moss text-stock-paper", button: LIGHT_BUTTON },
};

/** Half the window: the words on the page's edge, the product at the seam, next to the one it is chosen against. */
function Half({
  product,
  right,
  facts,
}: {
  product: ProductEntry;
  right: boolean;
  facts: ReactNode;
}) {
  const { ground, button } = GROUNDS[product.code];
  const id = productAnchor(product.code);
  const bag = product.code.startsWith("BAG_");
  const column = cn(
    "w-full max-w-[calc(var(--page-w)/2)]",
    right ? "pr-[var(--page-x)] pl-12" : "pr-12 pl-[var(--page-x)]",
  );
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        "row-span-4 grid scroll-mt-[var(--header-h)] grid-cols-[minmax(0,1fr)] grid-rows-subgrid gap-y-0",
        right ? "justify-items-start" : "justify-items-end",
        ground,
      )}
    >
      <div
        className={cn(
          column,
          "row-start-2 flex items-end justify-between gap-x-8",
          right && "flex-row-reverse",
        )}
      >
        <div className="big:w-[25rem] w-[19rem] min-w-0 self-center">
          <h2
            id={`${id}-title`}
            className="heading-serif big:text-[4rem] big:leading-[4.625rem] text-[2.875rem] leading-[3.375rem]"
          >
            {product.name}
          </h2>
          <p className="text-read big:text-lead mt-3 text-pretty">{product.text}</p>
          <QuoteLink
            label={`${QUOTE_LABEL}: ${product.name.toLowerCase()}`}
            className={cn("mt-6 h-11 px-6 text-[0.9375rem]", button)}
          />
        </div>
        <ProductFigure
          code={product.code}
          alt={productAlt(product.name)}
          className={cn(
            "shrink-0",
            bag
              ? "h-[clamp(15.5rem,45svh,calc(23.5*var(--u)))]"
              : "h-[clamp(14rem,40.5svh,calc(21.5*var(--u)))]",
          )}
        />
      </div>
      <div className={cn(column, "row-start-3 pt-[clamp(1rem,5svh,4rem)]")}>{facts}</div>
    </section>
  );
}

/** Two products that differ in one thing, the ground the print lies on, side by side: they stand on one line. */
export function ProductPair({
  products,
  factsOf,
}: {
  products: readonly ProductEntry[];
  factsOf: (code: ProductCode) => ReactNode;
}) {
  return (
    <div
      data-stop=""
      className="page-screen grid grid-cols-2 grid-rows-[1fr_auto_auto_1fr] [--u:calc((var(--page-w)-2*var(--page-x))/80)]"
    >
      {products.map((product, index) => (
        <Half
          key={product.code}
          product={product}
          right={index === 1}
          facts={factsOf(product.code)}
        />
      ))}
    </div>
  );
}
