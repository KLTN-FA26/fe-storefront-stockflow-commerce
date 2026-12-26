import type { RectMm } from "../engine/geometry/types";
import { createSurfaces } from "../engine/surfaces";
import type { PrintAreaCode } from "../engine/template/schema";
import { cellsOf, type Around, type Cell, type SampleProduct } from "./cells";

/** What is seen of a product by someone who looks at it: a face, or the part of a cup's wall that is turned to them. */
export type Front = { code: PrintAreaCode; view: RectMm };

/**
 * The product with a cup's wall laid out as a rectangle, for pictures: cut out of the arc its paper is printed on, the
 * front of a cup would stand bent.
 */
export const straightened = (product: SampleProduct): SampleProduct => ({
  ...product,
  surfaces: createSurfaces(product.template, "RECT_MEDIAN"),
});

const nearest = (cells: readonly Cell[], u: number) =>
  cells.reduce<Cell | null>(
    (best, cell) => (best && Math.abs(best.u - u) <= Math.abs(cell.u - u) ? best : cell),
    null,
  );

/**
 * The front of the product: the face it is looked at from first. Of a cup printed all round it is a third of the
 * wall, with whatever a sample (`around`) puts nearest to its middle in the middle.
 */
export function frontOf(product: SampleProduct, around?: Around): Front | null {
  const mainOn = (cells: Cell[], code?: PrintAreaCode) =>
    cells.filter((cell) => cell.place === "main" && (!code || cell.code === code));
  const [first] = mainOn(cellsOf(product));
  const surface = first && product.surfaces.byCode[first.code];
  if (!first || !surface) return null;
  const { code } = first;
  const thirds = mainOn(cellsOf(product), code);
  const cell = thirds.length === 3 ? thirds[1] : first;
  if (!cell) return null;
  const middle = nearest(mainOn(cellsOf(product, around), code), cell.u)?.u ?? cell.u;
  const from = surface.toFlat(middle - cell.span / 2, cell.v - cell.height / 2);
  const to = surface.toFlat(middle + cell.span / 2, cell.v + cell.height / 2);
  return {
    code,
    view: { x: from.x, y: from.y, width: to.x - from.x, height: to.y - from.y },
  };
}
