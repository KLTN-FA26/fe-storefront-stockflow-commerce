import { placedDpi, type ImageElement, type Placement, type PrintSurface } from "../../engine";
import type { FrameWindow } from "../../engine/surfaces/print-frames";
import { PAST_EDGE_MM, printedWindows, windowSize } from "../../engine/surfaces/print-windows";
import { SCALE_RANGE } from "./element-actions";
import type { openFrameBox } from "./safe-fit";
import { choiceFrames } from "./studio-paint";

/** A picture exported in whole pixels is off its page's proportions by less than this at a frame's edge. */
const FRAME_SLACK_MM = 0.6;

/**
 * How much of a face, in all, a picture may leave bare at its edges, where reaching past them would make it too coarse
 * for the print check: a picture drawn on the blank template is just as sharp as asked on the face itself.
 */
const BARE_HAIR_MM = 0.2;

/**
 * The bar's "Phủ kín mặt in": the image over all that prints where it sits, upright, bent round a cup. What reaches
 * past a face is cut there. Past a cup's frame hardly anything may reach (it would be refused), so there only a picture
 * of about the frame's own proportions, such as one drawn on the blank template, can cover it: null for any other.
 */
export function coverPlacement(
  services: Parameters<typeof openFrameBox>[0],
  element: ImageElement,
  surface: PrintSurface,
): { placement: Placement; wrap: true | undefined } | null {
  const frames = choiceFrames(services, surface);
  const middle = (w: FrameWindow) => (w.u0 + w.u1) / 2;
  const { u } = element.placement;
  const window = printedWindows(surface, frames).reduce((a, b) =>
    Math.abs(middle(b) - u) < Math.abs(middle(a) - u) ? b : a,
  );
  const { width, height } = windowSize(surface, window);
  const past = frames?.framed ? 0 : 2 * PAST_EDGE_MM[surface.kind];
  const across = (width + past) / element.widthMm;
  const down = (height + past) / element.heightMm;
  let scale = Math.max(across, down);
  if (frames?.framed) {
    const over = Math.max(scale * element.widthMm - width, scale * element.heightMm - height) / 2;
    if (over > frames.bleed) {
      if (over > FRAME_SLACK_MM) return null;
      scale = Math.min(across, down);
    }
  }
  const wrap = surface.kind === "sector" ? (true as const) : undefined;
  const laid = (at: number): Placement => ({
    u: middle(window),
    v: (window.v0 + window.v1) / 2,
    rotationDeg: 0,
    scale: at,
  });
  // Round a seam nothing may stay bare: there only what covers the whole wall is let over it.
  if (frames?.framed || !frames?.seam) {
    const dpi = placedDpi({ ...element, wrap, placement: laid(scale) }, surface);
    const sharp = ((scale * dpi) / services.template.minDpi) * (1 - 1e-9);
    const bare = Math.max(width - sharp * element.widthMm, height - sharp * element.heightMm);
    if (sharp < scale && bare <= BARE_HAIR_MM) scale = sharp;
  }
  if (scale < SCALE_RANGE.min || scale > SCALE_RANGE.max) return null;
  return { placement: laid(scale), wrap };
}
