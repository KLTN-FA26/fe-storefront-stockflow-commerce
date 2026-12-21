import type { RectMm } from "../geometry/types";
import { windowPath, type PrintFrames } from "./print-frames";
import type { PrintSurface } from "./types";

/** Room shown round a single frame in the editor (mm), so its edges and a little of what is past them show. */
export const FRAME_VIEW_MARGIN_MM = 8;

/**
 * The part of `surface` the editor shows for `frames` (owner decision 2026-12-21): a choice that prints one frame on a
 * cup (one side) shows that frame, grown by its bleed and `FRAME_VIEW_MARGIN_MM`, within the product's outline; any
 * other choice - all round, two frames, a bag face, none - shows the whole surface (null). Only the editor's view: the
 * document, the print file and the 3D texture keep the whole surface.
 */
export function frameView(surface: PrintSurface, frames: PrintFrames): RectMm | null {
  const [only, ...more] = frames.windows;
  const [u0, u1] = surface.uRange;
  if (!frames.framed || !only || more.length > 0 || only.u1 - only.u0 >= u1 - u0 - 1e-6)
    return null;
  const grow = frames.bleed + FRAME_VIEW_MARGIN_MM;
  const path = windowPath(surface, {
    u0: only.u0 - grow,
    u1: only.u1 + grow,
    v0: only.v0 - grow,
    v1: only.v1 + grow,
  });
  const xs: number[] = [];
  const ys: number[] = [];
  for (const cmd of path) {
    if (cmd.c === "M" || cmd.c === "L") {
      xs.push(cmd.x);
      ys.push(cmd.y);
    }
  }
  const box = surface.flatBounds;
  const x0 = Math.max(Math.min(...xs), box.x);
  const y0 = Math.max(Math.min(...ys), box.y);
  const x1 = Math.min(Math.max(...xs), box.x + box.width);
  const y1 = Math.min(Math.max(...ys), box.y + box.height);
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } : null;
}
