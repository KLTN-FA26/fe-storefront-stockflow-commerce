"use client";

import type { Ref } from "react";

import { productAnchor } from "@/content/pages/products";

import { IntentLink } from "../../intent-link";
import { LANDING_LINKS } from "../data/landing-facts";
import type { PrintLayout } from "../data/print-facts";
import { LAYOUT_NAMES } from "../data/product-looks";
import { FlatSheet, type SheetHandle } from "../flat-sheet";
import css from "../product-showcase.module.css";
import { type ShelfProduct, sizeRows, sizesOf } from "./facts";
import type { Item } from "./printing";
import { tabOf } from "./product-row";

/** Names one after another in one line of text: only the first keeps its capital. */
const listed = (names: readonly string[]) =>
  names.map((each, at) => (at ? each.charAt(0).toLowerCase() + each.slice(1) : each)).join(", ");

/**
 * What is said of the product in front: its name, its sheet laid flat, the layouts it is printed in and what each asks
 * for. One block at the left of the picture; the products beside it do not know what stands here.
 */
export function ShelfWords({
  ref,
  id,
  product,
  layout,
  products,
  ink,
  name,
  sheet,
  dressed,
  redraw,
  onLayout,
}: {
  ref: Ref<HTMLDivElement>;
  id: string;
  product: ShelfProduct;
  layout: PrintLayout;
  products: readonly ShelfProduct[];
  ink: string;
  name: string;
  sheet: Ref<SheetHandle>;
  /** The product as it stands in front now, and to draw it again: the sheet turns it to what is pointed at. */
  dressed: () => Item | undefined;
  redraw: () => void;
  onLayout: (layout: PrintLayout) => void;
}) {
  const row = product.layouts.find((each) => each.layout === layout)!;
  const sizes = sizesOf(product, row);
  const spare = sizeRows(product) - sizes.length;
  return (
    <div ref={ref} data-copy="shelf" className={css.words}>
      <h2 id="shelf-title" className="text-support">
        {products.length} loại ly, túi và hộp nhận in
      </h2>
      <div role="tabpanel" id={id} aria-labelledby={tabOf(product.code)} className={css.panel}>
        <p data-part="name" className="heading-page text-page-title">
          <span key={product.code} className={css.name}>
            {product.name}
          </span>
        </p>
        <FlatSheet
          ref={sheet}
          product={product}
          layout={layout}
          frameMm={row.methods.find((method) => method.frameWidthMm)?.frameWidthMm}
          ink={ink}
          name={name}
          products={products}
          dressed={dressed}
          redraw={redraw}
        />
        <div data-part="about" className={css.about}>
          <div role="group" aria-label="Bố cục in" className={css.layouts}>
            {product.layouts.map((each) => (
              <button
                key={each.layout}
                type="button"
                aria-pressed={each.layout === layout}
                className="text-support"
                onClick={() => onLayout(each.layout)}
              >
                {LAYOUT_NAMES[each.layout]}
              </button>
            ))}
          </div>
          <p className="text-support">
            {listed(row.methods.map((method) => method.name))}
            {sizes.map((size) => (
              <span key={size}>{size}</span>
            ))}
            {Array.from({ length: spare }, (_, index) => (
              <span key={index} aria-hidden>
                {" "}
              </span>
            ))}
          </p>
          <IntentLink
            href={`${LANDING_LINKS.products}#${productAnchor(product.code)}`}
            aria-label={`Xem chi tiết sản phẩm: ${product.name}`}
            className="text-support"
          >
            <span className="m-underline">Xem chi tiết sản phẩm</span>
          </IntentLink>
        </div>
      </div>
    </div>
  );
}
