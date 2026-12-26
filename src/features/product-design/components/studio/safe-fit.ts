/**
 * Fitting an element to a surface's print area: the image and text tools place new elements with
 * it, and the bar's "Vừa vùng in" fits an image with it.
 */
import {
  containmentPoints,
  elementOutline,
  surfaceSnapTargets,
  type DesignElement,
  type EditorController,
  type ImageElement,
  type Placement,
  type PrintSurface,
  type PointMm,
  type RectMm,
  type SurfacePoint,
} from "../../engine";
import {
  inFrame,
  onSeam,
  type FrameWindow,
  type PrintFrames,
} from "../../engine/surfaces/print-frames";
import { SCALE_RANGE } from "./element-actions";
import type { StudioServices } from "./studio-context";
import { choiceFrames } from "./studio-paint";

/** Halvings of a search: the answer is found to 2⁻³⁰ of the range searched. */
const FIT_STEPS = 30;

/** The print area of a surface as the studio reads it: its centre and its extent in `u` and `v`. */
export type SafeBox = { u: number; v: number; width: number; height: number };

/**
 * `surfaceSnapTargets` lists the centre lines (across, down), then the print-area edges (left, right,
 * top, bottom), measured along the surface's own centre lines.
 */
export function safeBox(surface: PrintSurface): SafeBox {
  const targets = surfaceSnapTargets(surface, []);
  const at = (index: number, axis: "u" | "v") => targets[index]?.[axis] ?? 0;
  return {
    u: at(0, "u"),
    v: at(1, "v"),
    width: at(3, "u") - at(2, "u"),
    height: at(5, "v") - at(4, "v"),
  };
}

/** Where a new element goes: the centre and extent of a box, and whether a flat point is in it. */
export type FitBox = SafeBox & { contains: (point: PointMm) => boolean };

/** The whole print area, up to the strips of the seam where the print goes all round and its ends meet. */
function wholeArea(surface: PrintSurface, frames?: PrintFrames | null): FitBox {
  const area = safeBox(surface);
  if (!frames?.seam) return { ...area, contains: (point) => surface.contains(point) };
  const { from, to } = frames.seam;
  return {
    ...area,
    u: (from + to) / 2,
    width: to - from,
    contains: (point) =>
      surface.contains(point) && !onSeam(frames, [surface.fromFlat(point.x, point.y)]),
  };
}

/** A frame inside its safe lines; the frame itself where they leave nothing. */
function insideLines(w: FrameWindow, { top, bottom, side }: PrintFrames["safe"]): FrameWindow {
  const inner = { u0: w.u0 + side, u1: w.u1 - side, v0: w.v0 + top, v1: w.v1 - bottom };
  return inner.u1 > inner.u0 && inner.v1 > inner.v0 ? inner : w;
}

/**
 * The print frame new content goes into: the one the stage shows (a cup printed on two sides: the open "Mặt trước" /
 * "Mặt sau"), or the one nearest `at` for a drop. A choice that prints the whole area, or none, is the whole print area
 * (`wholeArea`).
 */
export function openFrameBox(
  services: Pick<StudioServices, "editor" | "template"> &
    Partial<Pick<StudioServices, "printConfig">>,
  surface: PrintSurface,
  at?: { u: number },
): FitBox {
  const { editor, template, printConfig } = services;
  const frames = choiceFrames(
    { editor, template, ...(printConfig ? { printConfig } : {}) },
    surface,
  );
  const middle = (w: FrameWindow) => (w.u0 + w.u1) / 2;
  const { frameSide } = editor.store.getState();
  const index = Math.min(frameSide, (frames?.windows.length ?? 1) - 1);
  const window = at
    ? frames?.windows.reduce((a, b) =>
        Math.abs(middle(b) - at.u) < Math.abs(middle(a) - at.u) ? b : a,
      )
    : frames?.windows[index];
  if (!frames?.framed || !window) return wholeArea(surface, frames);
  const [u0, u1] = surface.uRange;
  const [v0, v1] = surface.vRange;
  const narrower = window.u1 - window.u0 < u1 - u0 - 1e-6;
  const shorter = window.v1 - window.v0 < v1 - v0 - 1e-6;
  if (!narrower && !shorter) return wholeArea(surface, frames);

  const box = insideLines(window, frames.safe);
  const only: PrintFrames = { ...frames, windows: [box], bleed: 0 };
  return {
    u: middle(box),
    v: (box.v0 + box.v1) / 2,
    width: box.u1 - box.u0,
    height: box.v1 - box.v0,
    contains: (point) => {
      const uv = [surface.fromFlat(point.x, point.y)];
      return surface.contains(point) && inFrame(only, uv) && !onSeam(frames, uv);
    },
  };
}

/**
 * The point the next new element goes to: `at` (a drop), else where the customer pointed (`EditorState.target`), else
 * none: the middle of the open frame.
 */
export const wantedPoint = (
  editor: EditorController,
  at?: SurfacePoint | undefined,
): SurfacePoint | undefined => at ?? editor.store.getState().target ?? undefined;

/** The point of the open print frame nearest to `point`: pressed beside a frame, the frame beside it is meant. */
export function nearestOpenPoint(
  services: Parameters<typeof openFrameBox>[0],
  surface: PrintSurface,
  point: SurfacePoint,
): SurfacePoint {
  const box = openFrameBox(services, surface, point);
  const near = (value: number, middle: number, size: number) =>
    Math.min(middle + size / 2, Math.max(middle - size / 2, value));
  return { u: near(point.u, box.u, box.width), v: near(point.v, box.v, box.height) };
}

/** The local box of an image or a shape: its frame, centred on the origin. */
export const frameOf = (element: Pick<ImageElement, "widthMm" | "heightMm">): RectMm => ({
  x: -element.widthMm / 2,
  y: -element.heightMm / 2,
  width: element.widthMm,
  height: element.heightMm,
});

/** Whether the whole outline of `element`, put at `placement`, is inside `safe`. */
function insideSafe(
  element: DesignElement,
  box: RectMm,
  surface: PrintSurface,
  placement: Placement,
  safe: FitBox,
): boolean {
  const placed = { ...element, placement };
  const outline = elementOutline(placed, surface, box);
  return containmentPoints(placed, surface, outline).every(safe.contains);
}

/**
 * The centre nearest `target` (along the line from the centre of `safe`, the print area or a frame of it) at which the
 * element, whose local `box` is given, upright at its own scale, lies wholly inside it: `target` itself when it does,
 * else found by halving. The safe centre, where the element was shrunk to fit, is the fallback.
 */
export function pullIntoSafe(
  element: DesignElement,
  box: RectMm,
  surface: PrintSurface,
  target: SurfacePoint,
  safe: FitBox = wholeArea(surface),
): Placement {
  const scale = element.placement.scale;
  const at = (t: number): Placement => ({
    u: safe.u + (target.u - safe.u) * t,
    v: safe.v + (target.v - safe.v) * t,
    rotationDeg: 0,
    scale,
  });
  if (insideSafe(element, box, surface, at(1), safe)) return at(1);
  let [low, high] = [0, 1];
  for (let step = 0; step < FIT_STEPS; step++) {
    const middle = (low + high) / 2;
    if (insideSafe(element, box, surface, at(middle), safe)) low = middle;
    else high = middle;
  }
  return at(low);
}

/**
 * The largest scale in `[low, high]` at which the element, whose local `box` is given, centred and
 * upright on `safe` (the print area, or a frame of it), has its whole outline inside it: `high` when that fits, else found by
 * halving (`low` when nothing larger does). Halving, not arithmetic, because a cup's print area is a
 * sector: a flat box as wide as the safe width at its middle sticks out at the bottom corners, and
 * one as tall as the safe height at the top ones; and the middle of its bottom edge leaves the
 * concave foot before its corners do, so the test reads `containmentPoints`, not only corners. A
 * text's box grows with its font size, so the scale found for a text is the factor to shrink its
 * size by.
 */
export function largestScaleInSafe(
  element: DesignElement,
  box: RectMm,
  surface: PrintSurface,
  low: number,
  high: number,
  safe: FitBox = wholeArea(surface),
): number {
  const fits = (scale: number) =>
    insideSafe(element, box, surface, { u: safe.u, v: safe.v, rotationDeg: 0, scale }, safe);

  if (fits(high)) return high;
  for (let step = 0; step < FIT_STEPS; step++) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  return low;
}

/**
 * The placement that fits the image in `safe` (the print area, or a frame of it): centred, upright, and as large as
 * keeps its whole outline inside (found by halving, because a cup's print area is a sector: a flat image as
 * wide as the safe width at its middle would stick out at the bottom corners). Within the scale
 * range the handles allow.
 */
export function fitPlacement(
  element: ImageElement,
  surface: PrintSurface,
  safe: FitBox = wholeArea(surface),
): Placement {
  const high = Math.max(
    SCALE_RANGE.min,
    Math.min(SCALE_RANGE.max, safe.width / element.widthMm, safe.height / element.heightMm),
  );
  return {
    u: safe.u,
    v: safe.v,
    rotationDeg: 0,
    scale: largestScaleInSafe(element, frameOf(element), surface, SCALE_RANGE.min, high, safe),
  };
}

/** The bar's "Vừa vùng in": fits the image in the print frame it sits in, "Mặt trước" or "Mặt sau" of a cup. */
export const fitInFrame = (
  services: Parameters<typeof openFrameBox>[0],
  element: ImageElement,
  surface: PrintSurface,
): Placement => fitPlacement(element, surface, openFrameBox(services, surface, element.placement));

/**
 * The placement that brings a text, or the box of a group of them, into the open print frame: centred, upright, and
 * smaller where it is too large. Never larger: the size of a text is the customer's.
 */
export function shrinkPlacement(
  services: Parameters<typeof openFrameBox>[0] & Pick<StudioServices, "sizer">,
  element: DesignElement,
  surface: PrintSurface,
): Placement {
  const safe = openFrameBox(services, surface);
  const box = services.sizer(element);
  const { scale: now } = element.placement;
  const scale = largestScaleInSafe(element, box, surface, SCALE_RANGE.min, now, safe);
  return { u: safe.u, v: safe.v, rotationDeg: 0, scale };
}
