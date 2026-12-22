import { cn } from "@/lib/cn";
import { PRODUCTS, type ProductCode } from "@/content/pages/products";

import { contentContainer } from "./page-frame";
import { ProductFigure } from "./product-figure";

/** The section of a product on the page, also the anchor other pages link to. */
export const productAnchor = (code: ProductCode) => code.toLowerCase().replaceAll("_", "-");

const isBag = (code: ProductCode) => code.startsWith("BAG_");

/**
 * The opening: the six products on one shelf, the bags at full height and the cups before the title. Each is the way
 * to its own section. They are set down one after another; the one pointed at comes forward into the light.
 */
export function ProductLineup() {
  return (
    <header className="m-under group/room bg-ground-moss text-stock-paper relative overflow-clip">
      <div
        aria-hidden="true"
        className="bg-ground-moss-low absolute inset-x-0 bottom-0 h-[8.25rem]"
      />
      <div
        aria-hidden="true"
        className="bg-stock-ink/45 absolute inset-0 opacity-0 transition-opacity duration-300 group-has-[a:focus-visible]/room:opacity-100 group-has-[a:hover]/room:opacity-100"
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
          {PRODUCTS.items.map((product, index) => (
            <li key={product.code} style={{ ["--i" as string]: index }}>
              <a
                href={`#${productAnchor(product.code)}`}
                className="group/item focus-visible:ring-stock-paper relative block rounded-[var(--r-sm)] focus-visible:ring-2 focus-visible:outline-none"
              >
                <span
                  aria-hidden="true"
                  className="bg-print-pale/30 absolute -inset-x-6 -top-10 bottom-16 rounded-[50%] opacity-0 blur-2xl transition-opacity duration-300 group-hover/item:opacity-100 group-focus-visible/item:opacity-100"
                />
                <span
                  aria-hidden="true"
                  className="m-contact bg-stock-ink/50 absolute inset-x-[7%] bottom-[5rem] h-3.5 rounded-[50%] blur-[6px]"
                />
                <span className="m-lower block">
                  <ProductFigure
                    code={product.code}
                    alt=""
                    priority
                    sizes="20rem"
                    className={cn(
                      "m-answer origin-bottom group-hover/item:translate-y-2 group-hover/item:scale-[1.07]",
                      "group-hover/shelf:group-not-hover/item:brightness-[0.6]",
                      isBag(product.code) ? "h-[25.5rem]" : "h-[14.5rem]",
                    )}
                  />
                </span>
                <span className="relative flex h-[5.5rem] items-center justify-center">
                  <span className="border-b border-current/40 pb-0.5 font-semibold transition-colors group-hover/item:border-current group-focus-visible/item:border-current">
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
