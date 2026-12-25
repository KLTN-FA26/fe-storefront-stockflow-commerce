import { Fragment, type ReactNode } from "react";

import { cta } from "@/components/storefront/cta";
import { QUOTE_LABEL } from "@/components/storefront/quote-label";
import { QuoteLink } from "@/components/storefront/quote-link";
import { onTone, type Tone } from "@/constants/tones";
import { productAnchor, type ProductCode, type ProductEntry } from "@/content/pages/products";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";
import { productAlt, ProductFigure } from "../product-figure";
import css from "./pair.module.css";

/** The ground each product stands on: one its own material stands out from, and never the one beside it. */
const GROUNDS: Readonly<Record<ProductCode, Tone>> = {
  CUP_PAPER_WHITE: "kraft",
  CUP_KRAFT: "paper",
  CUP_PET: "indigo",
  CUP_PP: "clear",
  BAG_KRAFT_BROWN: "paper",
  BAG_KRAFT_WHITE: "ochre",
};

const midSentence = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);

/** Half the window: the words on the page's edge, the product at the seam, next to the one it is chosen against. */
function Half({ product, right }: { product: ProductEntry; right: boolean }) {
  const { code, name, text } = product;
  const id = productAnchor(code);
  const isBag = code.startsWith("BAG_");
  const last = name.lastIndexOf(" ");
  const words = cn(css.words, right ? "pl-6" : "pr-6");
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      data-side={right ? "right" : "left"}
      {...onTone(GROUNDS[code])}
      className={cn("bg-bg-surface text-ink-primary scroll-mt-[var(--header-h)]", css.half)}
    >
      <div className={cn("bg-ground-moss-low", css.floor)} />
      <h2 id={`${id}-title`} className={cn("heading-page text-chapter row-start-2", words)}>
        {name.slice(0, last)} <br />
        {name.slice(last + 1)}
      </h2>
      <p className={cn("text-read row-start-3 mt-4 text-pretty", words)}>{text}</p>
      <div className={cn("row-start-4 mt-7", words)}>
        <QuoteLink
          product={id}
          label={`${QUOTE_LABEL}: ${midSentence(name)}`}
          className={cta({ size: "screen" })}
        />
      </div>
      <div data-kind={isBag ? "bag" : "cup"} className={css.product}>
        <ProductFigure code={code} alt={productAlt(name)} sizes={isBag ? "57vh" : "67vh"} />
      </div>
    </section>
  );
}

/**
 * Two products that differ in one thing, the ground the print lies on, side by side on one floor. What both are printed
 * by is said once, on the floor before them.
 */
export function ProductPair({
  products,
  facts,
}: {
  products: readonly ProductEntry[];
  facts: ReactNode;
}) {
  return (
    <div
      data-stop=""
      data-head={products[0] && GROUNDS[products[0].code]}
      className={cn("page-screen", css.pair)}
    >
      {products.map((product, index) => (
        <Fragment key={product.code}>
          <Half product={product} right={index === 1} />
        </Fragment>
      ))}
      <div data-words="paper" className={cn("text-ink-primary", css.facts)}>
        <div className={contentContainer}>{facts}</div>
      </div>
    </div>
  );
}
