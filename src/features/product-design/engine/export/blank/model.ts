import { mmToPx } from "../../geometry/units";
import {
  printFrames,
  type FrameRules,
  type FrameWindow,
  type PrintFrames,
} from "../../surfaces/print-frames";
import { PAST_EDGE_MM, printedWindows, windowSize } from "../../surfaces/print-windows";
import type { PrintSurface, SurfaceSet } from "../../surfaces/types";
import type { PrintAreaCode, ProductKind } from "../../template/schema";

// The blank template: what a customer draws on in a program of their own. One page for each stretch of the product
// that prints, laid straight and as large as it is on the product, so that a picture made of the page covers that
// stretch in the studio, edge to edge.

export type BlankSheet = {
  code: PrintAreaCode;
  name: string;
  widthMm: number;
  heightMm: number;
  /** What a picture of the page is to be exported at, and how many pixels that makes. */
  dpi: number;
  widthPx: number;
  heightPx: number;
  /** How far inside each edge words and logos are safe: at the sides past the strip that does not print. */
  safe: { top: number; bottom: number; side: number };
  /** The strip along the left edge and the one along the right where a cup's print ends meet, which do not print. */
  seamMm: number;
  /** What is there (`FrameRules.seamMode`): the glued edges of a paper cup, a gap on a plastic one. */
  seamMode: string | null;
};

/** The two frames of a cup printed on two sides, as the studio names them. */
const SIDE_NAMES = ["Mặt trước", "Mặt sau"];

/**
 * What a picture of a whole window needs to print at `least` DPI everywhere. More than that only on a cup: all round it
 * reaches a little past the edges, and bent round the wall it fans out towards the rim. Then a round number, to be typed.
 */
function dpiOf(surface: PrintSurface, frames: PrintFrames, window: FrameWindow, least: number) {
  const { width, height } = windowSize(surface, window);
  const isFace = surface.kind === "rect" && !frames.seam;
  const past = frames.framed || isFace ? 0 : 2 * PAST_EDGE_MM[surface.kind];
  const grown = Math.max((width + past) / width, (height + past) / height);
  const { apexMm: apex } = surface;
  const at = surface.toFlat((window.u0 + window.u1) / 2, (window.v0 + window.v1) / 2);
  const fanned = apex ? (height * grown) / 2 / Math.hypot(at.x - apex.x, at.y - apex.y) : 0;
  const needed = least * grown * (1 + fanned);
  return needed > least ? Math.ceil(needed / 10) * 10 : least;
}

/**
 * The pages of a template, in the order of its print areas: every face the print choice prints; of a cup its frames, or
 * its whole wall. Without a print choice every print area as it is. A picture on the product is to have `leastDpi`.
 */
export function blankSheets(
  surfaces: SurfaceSet,
  { kind, leastDpi }: { kind: ProductKind; leastDpi: number },
  rules: FrameRules | null,
  nameOf: (code: PrintAreaCode) => string,
): BlankSheet[] {
  return surfaces.order.flatMap((code): BlankSheet[] => {
    const surface = surfaces.byCode[code];
    if (!surface) return [];
    const frames = printFrames(rules ?? { printLayout: "FULL_WRAP" }, surface, kind);
    if (!frames.printed) return [];
    const { safe, seam, framed } = frames;
    const windows = printedWindows(surface, frames);
    return windows.map((window, i) => {
      const { width, height, perU } = windowSize(surface, window);
      const dpi = dpiOf(surface, frames, window, leastDpi);
      const seamMm = seam && !framed ? (seam.from - window.u0) * perU : 0;
      return {
        code,
        name: windows.length > 1 ? (SIDE_NAMES[i] ?? `Mặt ${i + 1}`) : nameOf(code),
        widthMm: width,
        heightMm: height,
        dpi,
        widthPx: Math.ceil(mmToPx(width, dpi)),
        heightPx: Math.ceil(mmToPx(height, dpi)),
        safe: { ...safe, side: seamMm + safe.side * perU },
        seamMm,
        seamMode: seam?.mode ?? null,
      };
    });
  });
}
