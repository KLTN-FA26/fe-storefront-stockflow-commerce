import type { PrintArea } from "../template/schema";
import { createRectSurface } from "./rect";
import type { PrintSurface } from "./types";

/** A face of a box: the print area is the whole face, `u` across and `v` down from its top-left seen from outside. */
export function createBoxSurface(area: PrintArea): PrintSurface {
  return createRectSurface({
    code: area.code,
    widthMm: area.widthMm,
    heightMm: area.heightMm,
    productHeightMm: area.heightMm,
    topMm: 0,
    vOffsetMm: 0,
  });
}
