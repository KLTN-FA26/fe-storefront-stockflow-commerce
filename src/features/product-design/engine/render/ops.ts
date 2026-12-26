import type { Hex, Stroke } from "../document/schema";
import type { ArtCmd } from "../artwork/path";
import type { Mat2D } from "../geometry/affine";
import type { PolarWarp } from "../geometry/polar-warp";
import type { PathCmd, PointMm, RectMm } from "../geometry/types";
import type { Guide } from "../surfaces/types";
import type { ArcGlyph } from "./arc-text";
import type { TextLayout } from "./text-layout";
import type { FrameGuides } from "../surfaces/print-frames";

/**
 * What a composition is for: the `editor` view adds the non-printing guides, `texture` and
 * `preview` feed the 3D model (so a kraft material is tinted), `print` is the artwork alone.
 */
export type ComposeTarget = "editor" | "texture" | "preview" | "print";

/** One filled outline of a library shape or of its base, in the op's local mm. */
export type ShapePath = { path: readonly ArtCmd[]; rule: "nonzero" | "evenodd"; color: Hex };

/** A picture drawn rigidly into its local `box` through `matrix`. */
export type ImageOp = Extract<DrawOp, { op: "image" }>;

/** Text lines drawn rigidly through `matrix`. */
export type TextOp = Extract<DrawOp, { op: "text" }>;

/** A wrapped image, remapped through its polar warp. */
export type WarpedImageOp = Extract<DrawOp, { op: "warpedImage" }>;

/**
 * One drawing instruction in flat mm. `compose` emits these and the executor replays them onto a
 * canvas or PDF (applying its own px-per-mm), so composition itself never touches a canvas.
 */
export type DrawOp =
  | { op: "save" }
  | { op: "restore" }
  | { op: "clip"; path: PathCmd[] }
  | { op: "fill"; path: PathCmd[]; color: Hex }
  /**
   * A library drawing repeated over `bounds`: one tile of `tileMm`, its `paths` centred on its middle, has that middle
   * at `origin`; the lattice turns about it. `key` and `colors` name what the paths are, for a cache.
   */
  | {
      op: "pattern";
      bounds: RectMm;
      origin: PointMm;
      key: string;
      colors: Hex[];
      paths: ShapePath[];
      tileMm: { w: number; h: number };
      rotationDeg: number;
    }
  | { op: "image"; matrix: Mat2D; box: RectMm; assetId: string; opacity: number }
  | {
      op: "text";
      matrix: Mat2D;
      layout: TextLayout;
      color: Hex;
      outline?: { color: Hex; widthMm: number };
      opacity: number;
    }
  | { op: "drawing"; id: string; matrix: Mat2D; box: RectMm; strokes: Stroke[]; opacity: number }
  /**
   * A library shape, its base first: one op, so a layer per element holds. Each path is filled whole by its rule. On a
   * wrapped shape the paths are already bent and `matrix` is the identity. All of it lies inside `box`.
   */
  | {
      op: "shape";
      id: string;
      matrix: Mat2D;
      box: RectMm;
      paths: ShapePath[];
      opacity: number;
    }
  /**
   * A wrapped text as vector glyphs along the arc (spec §5.2): `source` is its rigid op, which
   * gives the style; each glyph carries its own place.
   */
  | { op: "arcText"; source: TextOp; glyphs: ArcGlyph[] }
  /**
   * A wrapped image, remapped exactly through `warp` (spec §5.1); `source` is its rigid op, `id` its
   * element's (one cache entry each), `sheetRadiiMm` the radii about the apex the sheet spans.
   */
  | {
      op: "warpedImage";
      id: string;
      source: ImageOp;
      warp: PolarWarp;
      sheetRadiiMm: [inner: number, outer: number];
    }
  | { op: "multiply"; path: PathCmd[]; color: Hex }
  /** `fade`: what was drawn outside fades out instead of being veiled, so a picture under the canvas stays as it is. */
  | { op: "guides"; guides: Guide[]; shadeOutside: PathCmd[]; fade?: true }
  /** SF-7: the print option's frames, safe lines, bleed and seam on the editor (`frameGuides`). */
  | { op: "frames"; frames: FrameGuides; outline: PathCmd[] };
