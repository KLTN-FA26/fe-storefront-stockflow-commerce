import type { RectMm } from "../geometry/types";
import type { CupModel } from "../template/schema";
import type { PrintFrames } from "./print-frames";
import type { PrintSurface } from "./types";

// Owner decision 2026-12-26: the editor shows the bare cup, photographed from its own 3D model, behind the red frame of
// a print laid out as a rectangle (screen, dry offset, a straight cup). Only a picture under the drawing: the document,
// the print file, the colour count and the previews never read it.

/** How far the picture's camera looks down on the cup, so its mouth shows as a flat ellipse. */
export const PICTURE_TILT_RAD = (4 * Math.PI) / 180;

/**
 * What a picture of the cup shows, in mm on the picture's own plane: `x` from the cup's axis, `y` up from the middle of
 * its base (a camera without perspective, `PICTURE_TILT_RAD` above the horizon).
 */
export type PictureExtent = { halfWidthMm: number; topMm: number; bottomMm: number };

/** The frame shown (`side`), or null when the whole way round is: an all-round print, or the whole band on show. */
function shownFrame(surface: PrintSurface, frames: PrintFrames | null, side: number | null) {
  const frame = side === null || !frames?.framed ? undefined : frames.windows[side];
  const [u0, u1] = surface.uRange;
  return frame && frame.u1 - frame.u0 < u1 - u0 - 1e-6 ? frame : null;
}

/**
 * Where the picture of the cup goes on `surface`, in flat mm: its axis on the middle of the frame shown (`side`; null:
 * the whole band, the cup's front in its middle), its print band exactly as high as the flat one (owner decision
 * 2026-12-26: the frame may then reach a little past the cup's sides, as an all-round print does). Null on a surface
 * drawn as a fan, whose shape is not the cup's outline.
 */
export function cupBehind({
  model,
  surface,
  frames,
  side,
  extent,
}: {
  model: CupModel;
  surface: PrintSurface;
  frames: PrintFrames | null;
  side: number | null;
  extent: PictureExtent;
}): RectMm | null {
  if (surface.kind !== "rect") return null;
  const frame = shownFrame(surface, frames, side);
  const [u0, u1] = surface.uRange;
  const [v0, v1] = surface.vRange;
  const v = (v0 + v1) / 2;
  const at = surface.toFlat(frame ? (frame.u0 + frame.u1) / 2 : (u0 + u1) / 2, v);

  // The band's middle on the front of the wall, `v` down the slant from the rim, as the picture shows it.
  const taper = (model.topDiameterMm - model.bottomDiameterMm) / 2;
  const slant = Math.hypot(model.heightMm, taper);
  const height = model.heightMm - (v * model.heightMm) / slant;
  const radius = model.topDiameterMm / 2 - (v * taper) / slant;
  const [cos, sin] = [Math.cos(PICTURE_TILT_RAD), Math.sin(PICTURE_TILT_RAD)];
  const y = height * cos - radius * sin;

  // A mm down the slanting wall is seen a little shorter (2–3 %); the flat sheet has it whole.
  const scale = slant / (model.heightMm * cos - taper * sin);
  return {
    x: at.x - extent.halfWidthMm * scale,
    y: at.y - (extent.topMm - y) * scale,
    width: 2 * extent.halfWidthMm * scale,
    height: (extent.topMm - extent.bottomMm) * scale,
  };
}

/** The smallest box holding both. */
export function unionRect(a: RectMm, b: RectMm): RectMm {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
}
