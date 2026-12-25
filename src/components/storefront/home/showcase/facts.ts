import type { ProductCode } from "@/content/pages/products";

import {
  type LayoutMethod,
  layoutsOf,
  type PrintFacts,
  type PrintLayout,
  type PrintProductType,
} from "../data/print-facts";
import {
  flatPieces,
  PRODUCT_LOOKS,
  type ProductLook,
  SEEDED_LAYOUTS,
  SEEDED_PRODUCT_TYPES,
} from "../data/product-looks";

interface LayoutRow {
  layout: PrintLayout;
  methods: readonly LayoutMethod[];
}
export interface ShelfProduct extends PrintProductType {
  code: ProductCode;
  look: ProductLook;
  layouts: readonly LayoutRow[];
}

/** There is room for so many homes in the row. */
const MOST = 6;

/** The products of the print configuration that have a photograph; its seed, without sizes, while it is silent. */
export function shelfProducts(facts: PrintFacts | null): ShelfProduct[] {
  const types = facts && facts.productTypes.length > 0 ? facts.productTypes : SEEDED_PRODUCT_TYPES;
  return types
    .flatMap((type) => {
      const look = PRODUCT_LOOKS[type.code];
      const layouts = facts ? layoutsOf(facts, type.code) : (SEEDED_LAYOUTS[type.code] ?? []);
      return look && look.shape === type.shape && layouts.length > 0
        ? [{ ...type, code: type.code as ProductCode, look, layouts }]
        : [];
    })
    .slice(0, MOST);
}

/** The layout a product is met in: the print all round it, where it is printed so. */
export const firstOf = (layouts: readonly LayoutRow[]): PrintLayout =>
  layouts.some(({ layout }) => layout === "FULL_WRAP") ? "FULL_WRAP" : layouts[0]!.layout;

const mm = (value: number) => value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

/** The sizes the print configuration states for a layout; none when it states none. */
export function sizesOf(product: PrintProductType, row: LayoutRow): string[] {
  const framed = row.methods.find((method) => method.frameWidthMm);
  const pieces = flatPieces(product.shape, row.layout, product.templates[0]?.printAreas ?? [], {
    widthMm: framed?.frameWidthMm,
    heightMm: framed?.frameHeightMm,
  });
  return Array.from(
    new Set([
      ...pieces.flatMap(({ area }) =>
        area ? [`Vùng in ${mm(area.widthMm)} × ${mm(area.heightMm)} mm`] : [],
      ),
      ...row.methods.flatMap(({ frameWidthMm, frameHeightMm }) =>
        frameWidthMm
          ? [
              frameHeightMm
                ? `Khung in ${mm(frameWidthMm)} × ${mm(frameHeightMm)} mm`
                : `Khung in rộng ${mm(frameWidthMm)} mm`,
            ]
          : [],
      ),
    ]),
  );
}

/** How many rows of sizes the product's fullest layout has: the room for them does not change with the layout. */
export const sizeRows = (product: ShelfProduct) =>
  Math.max(...product.layouts.map((row) => sizesOf(product, row).length));
