import Image from "next/image";

import { cn } from "@/lib/cn";
import { PRODUCTS, type ProductCode } from "@/content/pages/products";

import { ContentTable } from "./content-blocks";
import { contentContainer, RelatedLinks } from "./page-frame";
import { ProductLineup } from "./product-lineup";
import { ProductPair } from "./product-pair";
import { RichText } from "./rich-text";

import type { ReactNode } from "react";

const sectionTitle = "heading-serif text-section text-ink-primary";
const anchor = "scroll-mt-[var(--header-h)]";

/** White or kraft paper, clear or frosted plastic, brown or white bag: the products come in pairs. */
const PAIRS = [0, 2, 4].map((start) => PRODUCTS.items.slice(start, start + 2));

/**
 * The products page: the six products together, then two by two on grounds of their own, then how an order counts and
 * what the price holds. `factsOf` draws what the print configuration says of a product.
 */
export function ProductsPage({ factsOf }: { factsOf: (code: ProductCode) => ReactNode }) {
  const { carton, price, models } = PRODUCTS;
  return (
    <div data-tone="moss" className="bg-bg-surface text-ink-primary">
      <ProductLineup />
      <div className="m-over">
        {PAIRS.map((pair, index) => (
          <ProductPair key={pair[0]?.code} products={pair} first={index === 0} factsOf={factsOf} />
        ))}

        <section
          id={carton.id}
          aria-labelledby={`${carton.id}-title`}
          className={cn(anchor, "bg-bg-subtle grid grid-cols-[7fr_5fr] items-stretch")}
        >
          <div className="relative min-h-[27rem]">
            <Image
              src={carton.picture.src}
              alt={carton.picture.alt}
              fill
              sizes="60vw"
              className="object-cover object-right"
            />
          </div>
          <div className="flex max-w-[33rem] flex-col justify-center py-14 pl-16">
            <h2
              id={`${carton.id}-title`}
              className="heading-serif text-[2.875rem] leading-[3.375rem]"
            >
              {carton.title}
            </h2>
            <div className="text-read mt-5 space-y-4">
              {carton.text.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </div>
          </div>
        </section>

        <div className="bg-bg-surface">
          <div className={cn(contentContainer, "grid grid-cols-12 gap-x-6 pt-20 pb-16")}>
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
              <p className="text-ink-secondary text-note mt-8">{PRODUCTS.sampleNote}</p>
            </section>
          </div>
          <RelatedLinks links={PRODUCTS.related} />
        </div>
      </div>
    </div>
  );
}
