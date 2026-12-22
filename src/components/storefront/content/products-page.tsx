import Image from "next/image";

import { cn } from "@/lib/cn";
import { PRODUCTS, type ProductCode, type ProductEntry } from "@/content/pages/products";
import { QuoteLink, QUOTE_LABEL } from "@/components/storefront/quote-link";

import { ContentTable } from "./content-blocks";
import { contentContainer, PageHeading, RelatedLinks } from "./page-frame";
import { ProductShot } from "./product-shot";
import { RichText } from "./rich-text";

import type { ReactNode } from "react";

const sectionTitle = "heading-serif text-section text-ink-primary";
const anchor = "scroll-mt-[var(--header-h)]";

const LIGHT_BUTTON = "bg-stock-paper text-stock-ink hover:bg-stock-white";
const DARK_BUTTON = "bg-stock-ink text-stock-paper hover:bg-print-coffee";

/**
 * The ground each product stands on: an ink or a stock of the palette, light and dark in turn, chosen so that the
 * product's own material stands out from it. `shot` is the picture's height in the scene; a bag fills more of its
 * photograph than a cup.
 */
const SCENES: Readonly<Record<ProductCode, { ground: string; button: string; shot: string }>> = {
  CUP_PAPER_WHITE: {
    ground: "bg-stock-paper text-stock-ink",
    button: DARK_BUTTON,
    shot: "h-[46rem] -bottom-14",
  },
  CUP_KRAFT: {
    ground: "bg-print-coffee text-stock-paper",
    button: LIGHT_BUTTON,
    shot: "h-[46rem] -bottom-14",
  },
  CUP_PET: {
    ground: "bg-print-indigo text-stock-paper",
    button: LIGHT_BUTTON,
    shot: "h-[46rem] -bottom-14",
  },
  CUP_PP: {
    ground: "bg-stock-clear text-stock-ink",
    button: DARK_BUTTON,
    shot: "h-[44rem] -bottom-12",
  },
  BAG_KRAFT_BROWN: {
    ground: "bg-print-moss text-stock-paper",
    button: LIGHT_BUTTON,
    shot: "h-[38rem] -bottom-6",
  },
  BAG_KRAFT_WHITE: {
    ground: "bg-stock-kraft text-stock-ink",
    button: DARK_BUTTON,
    shot: "h-[38rem] -bottom-6",
  },
};

/** One product across the whole window: the thing itself, what it suits, how it is printed, the way to a quote. */
function Scene({
  product,
  flipped,
  first,
  facts,
}: {
  product: ProductEntry;
  flipped: boolean;
  first: boolean;
  facts: ReactNode;
}) {
  const { ground, button, shot } = SCENES[product.code];
  const id = product.code.toLowerCase().replaceAll("_", "-");
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(anchor, "relative overflow-hidden", ground)}
    >
      <div className={cn(contentContainer, "grid grid-cols-12 gap-x-6")}>
        <div className={cn("relative col-span-7 min-h-[36rem]", flipped && "order-2")}>
          <ProductShot
            code={product.code}
            name={product.name}
            priority={first}
            className={cn("absolute left-1/2 -translate-x-1/2", shot)}
          />
        </div>
        <div className="col-span-5 self-center py-12">
          <h2 id={`${id}-title`} className="heading-serif text-[4.5rem] leading-[5.25rem]">
            {product.name}
          </h2>
          <p className="text-lead mt-4 text-pretty">{product.text}</p>
          <div className="mt-7">{facts}</div>
          <QuoteLink
            label={`${QUOTE_LABEL}: ${product.name.toLowerCase()}`}
            className={cn("mt-8 h-12 px-6 text-[0.9375rem]", button)}
          />
        </div>
      </div>
    </section>
  );
}

/**
 * The products page: six products, a scene each, then how an order counts and what the price holds. `factsOf` draws
 * what the print configuration says of a product.
 */
export function ProductsPage({ factsOf }: { factsOf: (code: ProductCode) => ReactNode }) {
  const { carton, price, models } = PRODUCTS;
  return (
    <>
      <PageHeading title={PRODUCTS.title} summary={PRODUCTS.summary} />
      {PRODUCTS.items.map((product, index) => (
        <Scene
          key={product.code}
          product={product}
          flipped={index % 2 === 1}
          first={index === 0}
          facts={factsOf(product.code)}
        />
      ))}

      <p className={cn(contentContainer, "text-ink-secondary text-note pt-5")}>
        {PRODUCTS.sampleNote}
      </p>

      <section
        id={carton.id}
        aria-labelledby={`${carton.id}-title`}
        className={cn(contentContainer, anchor, "grid grid-cols-12 items-center gap-x-6 pt-14")}
      >
        <div className="relative col-span-7 aspect-[16/9]">
          <Image
            src={carton.picture.src}
            alt={carton.picture.alt}
            fill
            sizes="55vw"
            className="object-cover"
          />
        </div>
        <div className="col-span-5 pl-10">
          <h2 id={`${carton.id}-title`} className={sectionTitle}>
            {carton.title}
          </h2>
          <div className="text-read text-ink-primary mt-4 space-y-4">
            {carton.text.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        </div>
      </section>

      <div className={cn(contentContainer, "grid grid-cols-12 gap-x-6 py-20")}>
        <section
          id={price.id}
          aria-labelledby={`${price.id}-title`}
          className={cn(anchor, "col-span-7")}
        >
          <h2 id={`${price.id}-title`} className={sectionTitle}>
            {price.title}
          </h2>
          <div className="mt-4">
            <ContentTable
              caption={price.caption}
              head={["Khoản", "Trên báo giá"]}
              rows={price.rows}
            />
          </div>
          <p className="text-ink-secondary mt-4 text-[0.9375rem]">{price.foot}</p>
        </section>
        <section
          id={models.id}
          aria-labelledby={`${models.id}-title`}
          className={cn(anchor, "col-span-5 pl-10")}
        >
          <h2 id={`${models.id}-title`} className={sectionTitle}>
            {models.title}
          </h2>
          <p className="text-read text-ink-primary mt-4">
            <RichText text={models.text} />
          </p>
        </section>
      </div>
      <RelatedLinks links={PRODUCTS.related} />
    </>
  );
}
