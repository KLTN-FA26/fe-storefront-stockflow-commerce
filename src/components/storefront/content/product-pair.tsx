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
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        "group/half flex scroll-mt-[var(--header-h)]",
        right ? "m-from-right" : "m-from-left justify-end",
        ground,
      )}
    >
      <div
        className={cn(
          "flex min-h-[clamp(35rem,calc(100svh-var(--header-h)),42rem)] w-full max-w-[calc(var(--page-w)/2)] flex-col gap-y-7 pt-[clamp(2.75rem,8svh,5.5rem)] pb-10",
          right ? "pr-[var(--page-x)] pl-12" : "pr-12 pl-[var(--page-x)]",
        )}
      >
        <div className={cn("flex items-end justify-between gap-x-8", right && "flex-row-reverse")}>
          <div className="w-[19rem] self-center">
            <h2 id={`${id}-title`} className="heading-serif text-[2.875rem] leading-[3.375rem]">
              {product.name}
            </h2>
            <p className="text-read mt-3 text-pretty">{product.text}</p>
            <QuoteLink
              label={`${QUOTE_LABEL}: ${product.name.toLowerCase()}`}
              className={cn("mt-6 h-11 px-6 text-[0.9375rem]", button)}
            />
          </div>
          <ProductFigure
            code={product.code}
            alt={productAlt(product.name)}
            turning
            className={cn(
              "m-answer shrink-0 origin-bottom group-hover/half:scale-[1.04]",
              bag ? "h-[20.5rem]" : "h-[19rem]",
            )}
          />
        </div>
        {facts}
      </div>
    </section>
  );
}

/** Two products that differ in one thing, the ground the print lies on, side by side across the window. */
export function ProductPair({
  products,
  factsOf,
  first,
}: {
  products: readonly ProductEntry[];
  factsOf: (code: ProductCode) => ReactNode;
  /** The first pair closes over the shelf, which shows between the halves; the next over the shelf's dark. */
  first: boolean;
}) {
  return (
    <div className={cn("grid grid-cols-2 overflow-clip", !first && "bg-ground-moss-low")}>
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
