import type { ProductCode } from "@/content/pages/products";
import { bySize, goodsSize } from "@/lib/catalog/goods-words";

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
import { goodsKind } from "../../desk/goods";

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
const MOST = 7;

/**
 * The templates of a type that are of the goods it is pictured by, the one it is shown in first: of several sizes the
 * middle one. The configuration has bowls under the types of cups, whose sizes are not theirs; a box has its own type.
 */
function ownTemplates({ name, shape, templates }: PrintProductType): PrintProductType["templates"] {
  const kind = goodsKind(name);
  const own = templates
    .filter(({ variantName }) => shape === "BOX" || !variantName || goodsKind(variantName) === kind)
    .sort((a, b) => bySize(goodsSize(a.variantName ?? ""), goodsSize(b.variantName ?? "")));
  const [usual] = own.splice(Math.floor((own.length - 1) / 2), 1);
  return usual ? [usual, ...own] : [];
}

/** Printed on one side a box is printed on its lid, and its photograph shows the front: that print cannot be drawn. */
const drawn = ({ shape }: PrintProductType, { layout }: LayoutRow) =>
  shape !== "BOX" || layout === "FULL_WRAP";

/** The products of the print configuration that have a photograph; its seed, without sizes, while it is silent. */
export function shelfProducts(facts: PrintFacts | null): ShelfProduct[] {
  const types = facts && facts.productTypes.length > 0 ? facts.productTypes : SEEDED_PRODUCT_TYPES;
  return types
    .flatMap((type) => {
      const look = PRODUCT_LOOKS[type.code];
      const printed = facts ? layoutsOf(facts, type.code) : (SEEDED_LAYOUTS[type.code] ?? []);
      const layouts = printed.filter((row) => drawn(type, row));
      return look && (look.shape === "CUP") === (type.shape === "CUP") && layouts.length > 0
        ? [
            {
              ...type,
              templates: ownTemplates(type),
              code: type.code as ProductCode,
              look,
              layouts,
            },
          ]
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
