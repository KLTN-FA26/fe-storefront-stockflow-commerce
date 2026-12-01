import type { PathCmd, PointMm, RectMm } from "../geometry/types";
import type { PrintAreaCode } from "../template/schema";
import { AREA_SAMPLE_INSET_MM } from "./types";
import type { PrintSurface } from "./types";

export type RectSurfaceSpec = {
  code: PrintAreaCode;
  /** The print area's size. */
  widthMm: number;
  heightMm: number;
  /** The product's side the area lies on: the area spans its width, `topMm` below its top edge. */
  productHeightMm: number;
  topMm: number;
  /** `v` at the area's top edge (a cylinder cup's band starts below the rim). */
  vOffsetMm: number;
};

function rectPath({ x, y, width, height }: RectMm): PathCmd[] {
  return [
    { c: "M", x, y },
    { c: "L", x: x + width, y },
    { c: "L", x: x + width, y: y + height },
    { c: "L", x, y: y + height },
    { c: "Z" },
  ];
}

function inRect(p: PointMm, r: RectMm): boolean {
  return p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height;
}

/** Steps along each edge of the area (BE `PrintSurface.Rect.areaSamples`: 11 points a side). */
const RECT_SAMPLE_STEPS = 10;

/** BE `Rect.areaSamples`: the area inset by `AREA_SAMPLE_INSET_MM`, 11 points along each side. */
function rectAreaSamples(area: RectMm): PointMm[] {
  const left = area.x + AREA_SAMPLE_INSET_MM;
  const top = area.y + AREA_SAMPLE_INSET_MM;
  const right = area.x + area.width - AREA_SAMPLE_INSET_MM;
  const bottom = area.y + area.height - AREA_SAMPLE_INSET_MM;
  const points: PointMm[] = [];
  for (let i = 0; i <= RECT_SAMPLE_STEPS; i++) {
    const fx = left + ((right - left) * i) / RECT_SAMPLE_STEPS;
    const fy = top + ((bottom - top) * i) / RECT_SAMPLE_STEPS;
    points.push({ x: fx, y: top }, { x: fx, y: bottom }, { x: left, y: fy }, { x: right, y: fy });
  }
  return points;
}

/**
 * Rectangular surface (bag sides, cylindrical cups). The flat origin is the product side's
 * top-left; `u`/`v` are mm from the area's top-left (`v` shifted by `vOffsetMm`), upright always 0.
 */
export function createRectSurface(spec: RectSurfaceSpec): PrintSurface {
  const { widthMm: w, heightMm: h, topMm } = spec;
  const flatBounds: RectMm = { x: 0, y: 0, width: w, height: spec.productHeightMm };
  const areaBounds: RectMm = { x: 0, y: topMm, width: w, height: h };

  return {
    code: spec.code,
    kind: "rect",
    flatBounds,
    areaBounds,
    uRange: [0, w],
    vRange: [spec.vOffsetMm, spec.vOffsetMm + h],
    toFlat: (u, v) => ({ x: u, y: v - spec.vOffsetMm + topMm, uprightRad: 0 }),
    fromFlat: (x, y) => ({ u: x, v: y - topMm + spec.vOffsetMm }),
    contains: (p) => inRect(p, areaBounds),
    areaSamples: () => rectAreaSamples(areaBounds),
    outline: () => rectPath(areaBounds),
    productOutline: () => rectPath(flatBounds),
    guides: () => [
      { kind: "product", path: rectPath(flatBounds) },
      { kind: "area", path: rectPath(areaBounds) },
    ],
    uvOf: (x, y) => [x / flatBounds.width, 1 - y / flatBounds.height],
  };
}
