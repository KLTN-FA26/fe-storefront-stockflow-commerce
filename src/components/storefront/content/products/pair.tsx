import { Fragment, type ReactNode } from "react";

import { cta } from "@/components/storefront/cta";
import { IntentLink } from "@/components/storefront/intent-link";
import { QUOTE_LABEL } from "@/components/storefront/quote-label";
import { QuoteLink } from "@/components/storefront/quote-link";
import { CustomerOnly, VisitorOnly } from "@/components/storefront/shell/session-view";
import { STORE_ROUTES } from "@/constants";
import { onTone, type Tone } from "@/constants/tones";
import {
  productAnchor,
  PRODUCTS,
  type ProductCode,
  type ProductEntry,
} from "@/content/pages/products";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";
import { productAlt, ProductFigure } from "../product-figure";
import css from "./pair.module.css";

const PICK_SIZE = PRODUCTS.pickSize;

/** The ground each product stands on: one its own material stands out from, and never the one beside it. */
const GROUNDS: Readonly<Record<ProductCode, Tone>> = {
  CUP_PAPER_WHITE: "kraft",
  CUP_KRAFT: "paper",
  CUP_PET: "indigo",
  CUP_PP: "clear",
  BOWL_KRAFT: "slate",
  BOX_WHITE: "wine",
  BAG_KRAFT_BROWN: "paper",
  BAG_KRAFT_WHITE: "ochre",
};

/** How much of the window a product takes: a bag is taller than a cup, a bowl and a box are wider than they are tall. */
const KIND: Readonly<Record<ProductCode, keyof typeof SIZES>> = {
  CUP_PAPER_WHITE: "cup",
  CUP_KRAFT: "cup",
  CUP_PET: "cup",
  CUP_PP: "cup",
  BOWL_KRAFT: "low",
  BOX_WHITE: "low",
  BAG_KRAFT_BROWN: "bag",
  BAG_KRAFT_WHITE: "bag",
};
const SIZES = { cup: "67vh", bag: "57vh", low: "66vh" } as const;

const midSentence = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);

/** Half the window: the words on the page's edge, the product at the seam, next to the one it is chosen against. */
function Half({ product, right }: { product: ProductEntry; right: boolean }) {
  const { code, name, text } = product;
  const id = productAnchor(code);
  const kind = KIND[code];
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
        <VisitorOnly>
          <QuoteLink
            product={id}
            label={`${QUOTE_LABEL}: ${midSentence(name)}`}
            className={cta({ size: "screen" })}
          />
        </VisitorOnly>
        <CustomerOnly>
          <IntentLink
            href={STORE_ROUTES.catalog.kind(id)}
            aria-label={`${PICK_SIZE}: ${midSentence(name)}`}
            className={cta({ size: "screen" })}
          >
            {PICK_SIZE}
          </IntentLink>
        </CustomerOnly>
      </div>
      <div data-kind={kind} data-turns="" className={css.product}>
        <ProductFigure code={code} alt={productAlt(name)} sizes={SIZES[kind]} />
        {/* The product itself leads there too; who hears the page has the button for it. */}
        <CustomerOnly>
          <IntentLink
            href={STORE_ROUTES.catalog.kind(id)}
            aria-hidden="true"
            tabIndex={-1}
            className="absolute inset-0"
          />
        </CustomerOnly>
      </div>
    </section>
  );
}

/**
 * Two products that differ in one thing, the ground the print lies on or the shape of it, side by side on one floor.
 * What they are printed by is said on the floor before them, once where it is the same for both.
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
      data-low={products.some(({ code }) => KIND[code] === "low") || undefined}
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
