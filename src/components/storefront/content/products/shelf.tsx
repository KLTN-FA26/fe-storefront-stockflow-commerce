import { PRODUCT_LOOKS } from "@/components/storefront/home/data/product-looks";
import { CustomerOnly, VisitorOnly } from "@/components/storefront/shell/session-view";
import { onTone } from "@/constants/tones";
import { PRODUCTS, type ProductCode } from "@/content/pages/products";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";
import { ProductFigure } from "../product-figure";
import { Brand } from "./brand";
import { ProductWay } from "./product-way";
import { Products } from "./products";
import css from "./shelf.module.css";

import type { CSSProperties } from "react";

const isBag = (code: ProductCode) => code.startsWith("BAG_");
const LARGEST: ProductCode = "BAG_KRAFT_BROWN";
/** A bag, the tallest of them, in centimetres. */
const BAG = PRODUCT_LOOKS[LARGEST]!.tall;
const tallOf = (code: ProductCode) => (PRODUCT_LOOKS[code]!.tall / BAG).toFixed(3);

/** The bowl stands on the cake box: the two widest things take one place, and the others keep their size. */
const UPON: ProductCode = "BOWL_KRAFT";
const UNDER: ProductCode = "BOX_WHITE";
const standOf = (code: ProductCode) =>
  code === UPON ? "upon" : code === UNDER ? "under" : undefined;
/** The places from the left; what stands on another takes none of its own. */
const PLACES = PRODUCTS.items.filter(({ code }) => code !== UPON).map(({ code }) => code);
const placeOf = (code: ProductCode) =>
  PLACES.findIndex((place) => place === (code === UPON ? UNDER : code)) + 1;

/**
 * The opening: the products on one floor, and the name and the ink they are printed in, which are the visitor's to
 * change. Each product is the way to its own place further down, for a customer to its sizes in the catalogue.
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
          <VisitorOnly>
            <p className="text-lead mt-2 text-pretty">{PRODUCTS.summary[0]}</p>
          </VisitorOnly>
          <CustomerOnly>
            <p className="text-lead mt-2 text-pretty">{PRODUCTS.invitation}</p>
          </CustomerOnly>
        </div>
        <Brand />
      </div>
      <Products className={css.products}>
        {PRODUCTS.items.map(({ code, name }, index) => (
          <li
            key={code}
            data-stand={standOf(code)}
            style={
              {
                gridColumn: placeOf(code),
                "--nth": index,
                "--tall": tallOf(code),
                ...(code === UPON ? { "--under": tallOf(UNDER) } : undefined),
              } as CSSProperties
            }
          >
            <ProductWay code={code} className="group/item block rounded-[var(--r-sm)]">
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
            </ProductWay>
          </li>
        ))}
      </Products>
    </header>
  );
}
