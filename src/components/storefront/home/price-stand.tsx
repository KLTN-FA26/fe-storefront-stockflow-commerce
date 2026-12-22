"use client";

import { ProductPrint } from "@/components/storefront/content/product-print";
import { cn } from "@/lib/cn";

import { LANDING_ASSETS } from "./data/landing-assets";
import { PRODUCT_LOOKS } from "./data/product-looks";
import css from "./price-reference.module.css";

import type { ProductCode } from "@/content/pages/products";

/**
 * The products of the stage above, standing one at a time on the floor of the price section with the visitor's own
 * print. All of them are drawn before one is asked for, so another is there at once; the lamp over it comes up again.
 */
export function PriceStand({
  codes,
  chosen,
}: {
  codes: readonly ProductCode[];
  chosen: ProductCode;
}) {
  return codes.map((code) => {
    const look = PRODUCT_LOOKS[code]!;
    return (
      <div
        key={code}
        data-turns
        aria-hidden="true"
        className={cn(css.product, look.shape === "BAG" && css.bag)}
        data-chosen={code === chosen || undefined}
        style={{
          ["--foot" as string]: look.foot,
          ["--thing" as string]: look.foot - look.top,
        }}
      >
        <ProductPrint code={code} src={LANDING_ASSETS[look.picture].src} ink={0} shelf />
      </div>
    );
  });
}
