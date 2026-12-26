import { uPerFlatMm } from "../geometry/element";
import type { FrameWindow, PrintFrames } from "./print-frames";
import type { PrintSurface } from "./types";

/**
 * The stretches of a surface one picture can cover, as large as they print: each of its frames, and where frames meet
 * at a seam only what lies between its strips; else the whole print area, whose seam cuts a picture that covers it all.
 */
export function printedWindows(surface: PrintSurface, frames: PrintFrames | null): FrameWindow[] {
  const [u0, u1] = surface.uRange;
  const [v0, v1] = surface.vRange;
  if (!frames?.framed) return [{ u0, u1, v0, v1 }];
  const { windows, seam } = frames;
  return seam
    ? windows.map((w) => ({ ...w, u0: Math.max(w.u0, seam.from), u1: Math.min(w.u1, seam.to) }))
    : windows;
}

/**
 * How far a picture that covers a whole face reaches past each of its edges, so that rounding leaves no hair of the
 * face bare: on a cup more, as its bent edge is checked along straight lines between points of it.
 */
export const PAST_EDGE_MM = { rect: 0.1, sector: 0.5 } as const;

/**
 * How large a window is on the product, laid straight: along the row through its middle, which on a cup is where a
 * picture bent round the wall keeps its width. `perU` is what one mm of `u` is worth on that row.
 */
export function windowSize(surface: PrintSurface, w: FrameWindow) {
  const perU = 1 / uPerFlatMm(surface, (w.u0 + w.u1) / 2, (w.v0 + w.v1) / 2);
  return { width: (w.u1 - w.u0) * perU, height: w.v1 - w.v0, perU };
}
