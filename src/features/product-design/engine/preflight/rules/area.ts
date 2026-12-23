import type { DesignElement } from "../../document/schema";
import { containmentPoints, elementOutline, paintedBox } from "../../geometry/element";
import { alongEdges, pointInPolygon } from "../../geometry/polygon";
import type { PointMm } from "../../geometry/types";
import type { PrintFrames } from "../../surfaces/print-frames";
import type { PrintSurface } from "../../surfaces/types";
import type { PreflightIssue, SurfaceScope } from "../types";
import { frameIssues } from "./print";

// BR-05 (docs 12 §6, chốt lại 2026-12-01): content stays on the print area. An image or a drawing that covers the whole
// area is a background, cut to the area (PO 2026-11-22, Q5 / SD-2, SD-3); the surface background, not an element,
// always may. Under a print method (FE-02 §A1, SF-7) the frames replace the area's edge, as the BE
// `LayoutPreflight.areaIssues` / `anchorIssues` do: past them by more than the bleed is cut off, then the seam.

/**
 * Outline points are tested this far (mm) inside the outline, so float noise on an element laid
 * exactly on a boundary (a background sized to the area) is not read as crossing it.
 */
const EDGE_TOLERANCE_MM = 0.001;

/** `outline` with every point moved `EDGE_TOLERANCE_MM` towards the outline's centre. */
function pulledIn(outline: PointMm[]): PointMm[] {
  const cx = outline.reduce((sum, p) => sum + p.x, 0) / outline.length;
  const cy = outline.reduce((sum, p) => sum + p.y, 0) / outline.length;
  return outline.map((p) => {
    const distance = Math.hypot(cx - p.x, cy - p.y);
    if (distance <= EDGE_TOLERANCE_MM) return p;
    const k = EDGE_TOLERANCE_MM / distance;
    return { x: p.x + (cx - p.x) * k, y: p.y + (cy - p.y) * k };
  });
}

/**
 * Whether the element covers any of the area: an edge runs through it, or it encloses the surface's
 * centre (BE `LayoutPreflight.overlapsArea`). A background larger than the area has every corner
 * outside it yet covers all of it, so the corners alone are not enough.
 */
function overlapsArea(surface: PrintSurface, outline: PointMm[]): boolean {
  const centre = surface.toFlat(
    (surface.uRange[0] + surface.uRange[1]) / 2,
    (surface.vRange[0] + surface.vRange[1]) / 2,
  );
  return alongEdges(outline).some((p) => surface.contains(p)) || pointInPolygon(centre, outline);
}

/** Whether the outline encloses every sample of the area (BE `areaSamples` all in the outline): a background. */
const coversArea = (surface: PrintSurface, outline: PointMm[]) =>
  surface.areaSamples().every((p) => pointInPolygon(p, outline));

/**
 * Where an element sits on its surface (BE `LayoutPreflight.areaIssues` / `anchorIssues`), in the BE's order:
 * `OUTSIDE_PRINT_AREA` when it covers none of the area; an image or a drawing covering all of it is a background and
 * passes; then, with no print method (`frames` null), when a text is anchored off the area or any of it reaches past
 * the area. Under a print method the frames decide instead (`frameIssues`): reaching past the area within the bleed is
 * fine, past it is cut off, and a face the layout leaves out is not checked. "Any of it" is read off
 * `containmentPoints`: on the cup the middle of an edge counts too.
 */
export function areaIssues(
  scope: SurfaceScope,
  el: DesignElement,
  frames: PrintFrames | null,
): PreflightIssue[] {
  const { input, surface, code } = scope;
  const outline = pulledIn(elementOutline(el, surface, paintedBox(el, input.sizer)));
  const at = { surfaceCode: code, elementId: el.id };
  const outside: PreflightIssue = {
    ruleId: "OUTSIDE_PRINT_AREA",
    level: "fail",
    message: "Phần tử nằm ngoài vùng in và sẽ bị cắt mất.",
    ...at,
  };

  if (!overlapsArea(surface, outline)) return [outside];
  // A text is never a background: its lines stay on the area (the BE measures them with `TextMetrics` too).
  if (el.type !== "text" && coversArea(surface, outline)) return [];
  const points = containmentPoints(el, surface, outline);
  if (frames) {
    if (!frames.printed) return [];
    // BE `areaIssues` for a text: its anchor joins the outline's points, in a frame and off the seam (the BE falls
    // back to the anchor alone for a font or a letter its `TextMetrics` table does not hold).
    const anchor = el.type === "text" ? [surface.toFlat(el.placement.u, el.placement.v)] : [];
    return frameIssues(frames, surface, [...anchor, ...points], at);
  }
  // BE `anchorIssue`: a text anchored off the area is outside it, wherever its lines reach (C11).
  if (el.type === "text" && !surface.contains(surface.toFlat(el.placement.u, el.placement.v))) {
    return [outside];
  }
  return points.some((p) => !surface.contains(p)) ? [outside] : [];
}
