import type { ReactNode } from "react";

import { goodsLook } from "@/components/storefront/desk/goods";
import { quoteTarget } from "@/components/storefront/home/stage/quote-target";
import { QUOTE_LABEL } from "@/components/storefront/quote-label";
import { CustomerOnly, VisitorOnly } from "@/components/storefront/shell/session-view";
import { onTone } from "@/constants/tones";
import { productAnchor, PRODUCTS } from "@/content/pages/products";

import { contentContainer } from "./page-frame";
import { productAlt, ProductFigure } from "./product-figure";
import { Carton } from "./products/carton";
import { ProductTile, ProductTiles } from "./products/product-tile";

/**
 * The products page: what we print on, each product introduced once, then how an order counts. No variant is listed.
 * `catalogue` is the products as the back end has them, for a customer; it answers nobody without a session (kltn-docs
 * 13 BR-02), so a visitor is shown the kinds of goods by our own pictures and asks for a quote.
 */
export function ProductsPage({ catalogue }: { catalogue: ReactNode }) {
  return (
    <div {...onTone("white")} className="bg-bg-surface text-ink-primary">
      <CustomerOnly>{catalogue}</CustomerOnly>
      <VisitorOnly>
        <div className={contentContainer}>
          <div className="flex flex-col justify-between gap-x-16 gap-y-3 pt-10 pb-8 lg:flex-row lg:items-end lg:pt-14 lg:pb-10">
            <h1 className="heading-page text-page-title">{PRODUCTS.title}</h1>
            <p className="text-lead max-w-[26em] text-pretty lg:pb-3">{PRODUCTS.summary[0]}</p>
          </div>
        </div>
        <ProductTiles>
          {PRODUCTS.items.map(({ code, name, text }) => {
            const look = goodsLook(name);
            return (
              <ProductTile
                key={code}
                id={productAnchor(code)}
                name={name}
                text={text}
                href={quoteTarget(false, productAnchor(code))}
                label={QUOTE_LABEL}
                tone={look.tone}
                wide={look.wide > 1}
              >
                <div className="flex h-full items-end justify-center pb-[8%]">
                  <ProductFigure
                    code={code}
                    alt={productAlt(name)}
                    sizes="(min-width: 80rem) 28rem, 18rem"
                    className={look.wide > 1 ? "h-[46%]" : "h-[86%]"}
                  />
                </div>
              </ProductTile>
            );
          })}
        </ProductTiles>
      </VisitorOnly>
      <Carton />
    </div>
  );
}
