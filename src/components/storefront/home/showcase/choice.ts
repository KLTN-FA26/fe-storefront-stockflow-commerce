import type { PrintLayout } from "../data/print-facts";
import { QUANTITIES, type Quantity } from "../data/quantities";
import { type TriedPrint, triedPrint, tryPrint, useTriedPrint } from "../tried-print";
import { firstOf, type ShelfProduct } from "./facts";

/**
 * Which product stands in front at the end of the film, the layout each was left in, and the pieces its price is asked
 * for. Whatever is said beside the products reads the same choice, and it goes along to the end of the page with the
 * name and the ink (`tried-print.ts`). That keeps the layout of the one in front only; the others' last with the page.
 */
let left: Readonly<Partial<Record<string, PrintLayout>>> = {};

/** A layout the configuration has taken away since is none. */
function layoutIn(tried: TriedPrint, each: ShelfProduct): PrintLayout {
  const kept = each.code === tried.product ? tried.layout : tried.product && left[each.code];
  return each.layouts.find(({ layout }) => layout === kept)?.layout ?? firstOf(each.layouts);
}

export function chooseProduct(next: ShelfProduct) {
  const tried = triedPrint();
  const { product, layout } = tried;
  // Without a choice before it this is the first one, or the first since the visitor had all of it forgotten.
  if (!product) left = {};
  else if (layout) left = { ...left, [product]: layout };
  tryPrint({ product: next.code, layout: layoutIn(tried, next) });
}

export const chooseLayout = ({ code }: ShelfProduct, layout: PrintLayout) =>
  tryPrint({ product: code, layout });

export const chooseQuantity = (product: ShelfProduct, quantity: Quantity) =>
  tryPrint({ product: product.code, layout: layoutIn(triedPrint(), product), quantity });

/** The product in front, its place in the row, the layout every product is shown in, and the quantity. */
export function useChoice(products: readonly ShelfProduct[]) {
  const tried = useTriedPrint();
  const index = Math.max(
    0,
    products.findIndex((each) => each.code === tried.product),
  );
  return {
    index,
    product: products[index],
    layoutOf: (each: ShelfProduct) => layoutIn(tried, each),
    quantity: tried.quantity ?? QUANTITIES[0],
  };
}
