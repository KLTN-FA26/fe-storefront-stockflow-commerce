import { cn } from "@/lib/cn";
import { PRODUCTS, type ProductCode } from "@/content/pages/products";

import { contentContainer } from "./page-frame";
import { ProductFigure } from "./product-figure";

/** The section of a product on the page, also the anchor other pages link to. */
export const productAnchor = (code: ProductCode) => code.toLowerCase().replaceAll("_", "-");

const isBag = (code: ProductCode) => code.startsWith("BAG_");

/**
 * The opening: the six products on one shelf, the bags at full height and the cups before the title. Each is the way
 * to its own section; the one pointed at stays lit and the others step back.
 */
export function ProductLineup() {
  return (
    <header className="bg-ground-moss text-stock-paper relative overflow-clip">
      <div
        aria-hidden="true"
        className="bg-ground-moss-low absolute inset-x-0 bottom-0 h-[8.25rem]"
      />
      <div
        className={cn(
          contentContainer,
          "relative flex h-[clamp(36rem,calc(100svh-var(--header-h)),42rem)] flex-col justify-end",
        )}
      >
        <div className="absolute top-[clamp(2.25rem,7svh,4.5rem)] max-w-[44rem]">
          <h1 className="heading-serif text-[5rem] leading-[5.5rem]">{PRODUCTS.title}</h1>
          <p className="text-lead mt-3 max-w-[36rem] text-pretty">{PRODUCTS.summary[0]}</p>
        </div>
        <ul className="group/shelf flex items-end justify-between">
          {PRODUCTS.items.map((product) => (
            <li key={product.code}>
              <a
                href={`#${productAnchor(product.code)}`}
                className="group/item focus-visible:ring-stock-paper block rounded-[var(--r-sm)] transition-opacity duration-300 group-hover/shelf:not-hover:opacity-50 focus-visible:ring-2 focus-visible:outline-none"
              >
                <ProductFigure
                  code={product.code}
                  alt=""
                  priority
                  sizes="20rem"
                  className={cn(
                    "transition-transform duration-300 group-hover/item:-translate-y-2",
                    isBag(product.code) ? "h-[25.5rem]" : "h-[14.5rem]",
                  )}
                />
                <span className="flex h-[5.5rem] items-center justify-center">
                  <span className="border-b border-current/40 pb-0.5 font-semibold group-hover/item:border-current group-focus-visible/item:border-current">
                    {product.name}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
