import { PRODUCT_LOOKS } from "@/components/storefront/home/data/product-looks";
import { onTone } from "@/constants/tones";
import { productAnchor, PRODUCTS, type ProductCode } from "@/content/pages/products";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";
import { ProductFigure } from "../product-figure";
import { Brand } from "./brand";
import { Products } from "./products";
import css from "./shelf.module.css";

import type { CSSProperties } from "react";

const isBag = (code: ProductCode) => code.startsWith("BAG_");
const LARGEST: ProductCode = "BAG_KRAFT_BROWN";
/** A bag, the tallest of them, in centimetres. */
const BAG = PRODUCT_LOOKS[LARGEST]!.tall;

/**
 * The opening: the six products on one floor, and the name and the ink they are printed in, which are the visitor's to
 * change. Each product is the way to its own place further down.
 */
export function Shelf() {
  return (
    <header
      data-stop=""
      {...onTone("moss")}
      className={cn(
        "page-screen bg-bg-surface text-ink-primary relative flex flex-col overflow-clip",
        css.shelf,
      )}
    >
      <div className={cn("bg-ground-moss-low", css.floor)} />
      <div className={css.light} />
      <div
        className={cn(
          contentContainer,
          "relative grid flex-1 grid-cols-2 content-center items-start py-4",
        )}
      >
        <div className="pr-8">
          <h1 className="heading-page text-page-title">{PRODUCTS.title}</h1>
          <p className="text-lead mt-2 text-pretty">{PRODUCTS.summary[0]}</p>
        </div>
        <Brand />
      </div>
      <Products className={css.products}>
        {PRODUCTS.items.map(({ code, name }, index) => (
          <li
            key={code}
            style={
              {
                "--nth": index,
                "--tall": (PRODUCT_LOOKS[code]!.tall / BAG).toFixed(3),
              } as CSSProperties
            }
          >
            <a
              data-turns=""
              href={`#${productAnchor(code)}`}
              className="group/item block rounded-[var(--r-sm)]"
            >
              <ProductFigure
                code={code}
                alt=""
                opens
                eager
                first={code === LARGEST}
                sizes={isBag(code) ? "55vh" : "44vh"}
              />
              <span className={css.name}>
                <span className="m-underline text-support border-b border-current/40 font-semibold whitespace-nowrap">
                  {name}
                </span>
              </span>
            </a>
          </li>
        ))}
      </Products>
    </header>
  );
}
