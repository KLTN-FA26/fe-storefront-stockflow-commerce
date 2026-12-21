import type { PathCmd, PointMm, RectMm } from "../geometry/types";
import type { PrintAreaCode } from "../template/schema";

/**
 * One of the two lines of the 2D template (owner decision 2026-12-01, docs 12 §4.2 b4): the
 * product's outline (a cup's whole wall, a bag's whole side) and the print area inside it.
 */
export type Guide = { kind: "product" | "area"; path: PathCmd[] };

/** A dieline point plus the direction that reads as "up" on the product there (radians). */
export type FlatPoint = PointMm & { uprightRad: number };

/**
 * How a tapered cup's wall is laid out for drawing and for the print file - the print method's `taperedCupArtwork`
 * (BE `PrintArtwork`, owner decision N1): its sector (`FLAT_DEVELOPED`, printed flat before the cup is formed), or a
 * rectangle along the median circumference (`RECT_MEDIAN`, printed on the formed cup, the producer bends it). A straight
 * cup and a bag face are rectangles either way.
 */
export type ArtworkForm = "FLAT_DEVELOPED" | "RECT_MEDIAN";

/** Surface coordinates in mm: `u` across the print area, `v` down from its top (spec §4.3). */
export type SurfacePoint = { u: number; v: number };

/**
 * One print area unrolled into flat coordinates. The flat origin is the top-left of `flatBounds`,
 * the product's outline: the editor and the 3D texture show all of it. The design file is the
 * print area alone (`areaBounds`, BE `PrintSurface.flatWidth/flatHeight`): no bleed, no safe line,
 * no glue flap — the producer adds what the press needs (docs 12 §3, BR-05).
 */
export interface PrintSurface {
  code: PrintAreaCode;
  kind: "rect" | "sector";
  flatBounds: RectMm;
  /** The print area's bounding box in flat coordinates: the design file's page for this area. */
  areaBounds: RectMm;
  uRange: [number, number];
  vRange: [number, number];
  /** The flat position of the cone's apex: set on sector (cup) surfaces only. */
  apexMm?: PointMm;
  toFlat(u: number, v: number): FlatPoint;
  fromFlat(x: number, y: number): SurfacePoint;
  /** Whether `p` lies on the print area (BE `PrintSurface.contains`). */
  contains(p: PointMm): boolean;
  /**
   * Points just inside the print area's outline, around all of it (BE `PrintSurface.areaSamples`,
   * inset `AREA_SAMPLE_INSET_MM`): an element whose outline encloses every one covers the whole
   * area — a background, cut to the area.
   */
  areaSamples(): PointMm[];
  /** The print area's outline. */
  outline(): PathCmd[];
  /** The product's outline: the whole cup wall, or the whole bag side. */
  productOutline(): PathCmd[];
  guides(): Guide[];
  /** Flat point → texture UV over `flatBounds` (V grows upwards, as in three.js). */
  uvOf(x: number, y: number): [number, number];
}

/** How far inside the area's outline its samples lie, so a boundary hit is never a coin flip (BE `SAMPLE_INSET_MM`). */
export const AREA_SAMPLE_INSET_MM = 0.01;

/** Every print surface of a template, in `printAreas` order. */
export type SurfaceSet = {
  order: PrintAreaCode[];
  byCode: Readonly<Partial<Record<PrintAreaCode, PrintSurface>>>;
};
