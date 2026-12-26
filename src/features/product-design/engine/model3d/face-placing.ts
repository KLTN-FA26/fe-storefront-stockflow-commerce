import { Vector3 } from "three";

import type { BagModel, BoxModel, PrintAreaCode } from "../template/schema";

/** Where a flat face lies in space: the way it looks, and where on it a point is. */
export type FacePlacing = {
  outward: Vector3;
  /** The point's share of the face seen from outside: from its left edge, and from its top edge. */
  share: (p: Vector3) => [number, number];
};

/** The upright part a product's walls are printed on, centred on the Y axis. */
type Walls = { widthMm: number; depthMm: number; topYMm: number; heightMm: number };

function wallsOf(model: BagModel | BoxModel): Walls {
  if (model.kind === "parametric-box") {
    const { widthMm, depthMm, heightMm } = model;
    return { widthMm, depthMm, topYMm: heightMm, heightMm };
  }
  // The printed panel runs from the bottom margin up to the top fold (kltn-docs 01 §4.10, 2026-12-03).
  const topYMm = model.heightMm - model.topFoldMm;
  return {
    widthMm: model.widthMm,
    depthMm: model.gussetMm,
    topYMm,
    heightMm: topYMm - model.bottomMarginMm,
  };
}

/**
 * The face `code` of a bag or a box, or `null` when that product has no such face. Seen from outside, the front runs
 * towards +X, the right wall towards −Z, the back towards −X and the left wall towards +Z (as `segmentsOf` in
 * `viewer3d/bag-mesh.ts`), all of them down towards −Y. A box's lid and base both run towards +X: the lid down from its
 * hinge (z −depth/2) to the front, the base down from the front edge to the back.
 */
export function facePlacing(code: PrintAreaCode, model: BagModel | BoxModel): FacePlacing | null {
  const { widthMm, depthMm, topYMm, heightMm } = wallsOf(model);
  const across = (p: Vector3) => (p.x + widthMm / 2) / widthMm;
  const deep = (p: Vector3) => (p.z + depthMm / 2) / depthMm;
  const down = (p: Vector3) => (topYMm - p.y) / heightMm;
  const isBox = model.kind === "parametric-box";
  switch (code) {
    case "FRONT":
      return { outward: new Vector3(0, 0, 1), share: (p) => [across(p), down(p)] };
    case "BACK":
      return { outward: new Vector3(0, 0, -1), share: (p) => [1 - across(p), down(p)] };
    case "RIGHT":
      return { outward: new Vector3(1, 0, 0), share: (p) => [1 - deep(p), down(p)] };
    case "LEFT":
      return { outward: new Vector3(-1, 0, 0), share: (p) => [deep(p), down(p)] };
    case "TOP":
      return isBox ? { outward: new Vector3(0, 1, 0), share: (p) => [across(p), deep(p)] } : null;
    case "BOTTOM":
      return isBox
        ? { outward: new Vector3(0, -1, 0), share: (p) => [across(p), 1 - deep(p)] }
        : null;
    default:
      return null;
  }
}
