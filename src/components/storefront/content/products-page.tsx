import { onTone } from "@/constants/tones";
import { PRODUCTS, type ProductCode } from "@/content/pages/products";

import { PageEnding } from "./page-ending";
import { Carton } from "./products/carton";
import { ProductPair } from "./products/pair";
import { PriceSum } from "./products/price-sum";
import { Shelf } from "./products/shelf";

import type { ReactNode } from "react";

/** White or kraft paper, clear or frosted plastic, brown or white bag: the products come in pairs. */
const PAIRS = [0, 2, 4].map((start) => PRODUCTS.items.slice(start, start + 2));

/**
 * The products page: the six products together, then two by two on grounds of their own, then how an order counts and
 * what the price holds. `factsOf` draws what the print configuration says of products.
 */
export function ProductsPage({
  factsOf,
}: {
  factsOf: (codes: readonly ProductCode[]) => ReactNode;
}) {
  return (
    <div data-head="moss" {...onTone("moss")} className="bg-bg-surface text-ink-primary">
      <Shelf />
      {PAIRS.map((pair) => (
        <ProductPair
          key={pair[0]?.code}
          products={pair}
          facts={factsOf(pair.map(({ code }) => code))}
        />
      ))}
      <Carton />
      <PriceSum />
      <PageEnding from="products" />
    </div>
  );
}
