import type { BagModel, PrintArea } from "../template/schema";
import { createRectSurface } from "./rect";
import type { PrintSurface } from "./types";

/**
 * A bag side: the area spans the side's width under the top fold (BE `PrintConfigRules.bagAreas`);
 * `u = x`, `v = y` from the area's top-left. The product line is the whole side, top fold included.
 */
export function createBagSurface(model: BagModel, area: PrintArea): PrintSurface {
  return createRectSurface({
    code: area.code,
    widthMm: area.widthMm,
    heightMm: area.heightMm,
    productHeightMm: Math.max(model.heightMm, area.heightMm),
    topMm: Math.max(model.heightMm - area.heightMm, 0),
    vOffsetMm: 0,
  });
}
