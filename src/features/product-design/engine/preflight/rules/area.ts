import type { DesignElement } from "../../document/schema";
import { containmentPoints, elementOutline } from "../../geometry/element";
import { alongEdges, pointInPolygon } from "../../geometry/polygon";
import type { PointMm } from "../../geometry/types";
import type { PrintSurface } from "../../surfaces/types";
import type { PreflightIssue, SurfaceScope } from "../types";

// BR-05 (docs 12 §6, chốt lại 2026-12-01): content stays on the print area — the one line to keep
// inside; there is no safe line, no bleed and no glue flap (the producer adds them). An image or a
// drawing that covers the whole area is a background, cut to the area (PO 2026-11-22, Q5 / SD-2,
// SD-3: as the BE `LayoutPreflight.areaIssue`); the surface background, not an element, always may.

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
 * Where an element sits on its surface (BE `LayoutPreflight.areaIssue` / `anchorIssue`):
 * `OUTSIDE_PRINT_AREA` when it covers none of the area, when a text is anchored off it, or when any
 * of it reaches past the area — unless an image or a drawing covers all of it (a background, cut to
 * the area). "Any of it" is read off `containmentPoints`: on the cup the middle of an edge counts too.
 */
export function areaIssues(scope: SurfaceScope, el: DesignElement): PreflightIssue[] {
  const { input, surface, code } = scope;
  const outline = pulledIn(elementOutline(el, surface, input.sizer(el)));
  const at = { surfaceCode: code, elementId: el.id };
  const outside: PreflightIssue = {
    ruleId: "OUTSIDE_PRINT_AREA",
    level: "fail",
    message: "Phần tử nằm ngoài vùng in và sẽ bị cắt mất.",
    ...at,
  };

  if (!overlapsArea(surface, outline)) return [outside];
  // BE `anchorIssue`: a text anchored off the area is outside it, wherever its lines reach (C11).
  if (el.type === "text" && !surface.contains(surface.toFlat(el.placement.u, el.placement.v))) {
    return [outside];
  }
  // The studio measures text, the server cannot: a text is never a background, its lines stay on the area.
  if (el.type !== "text" && coversArea(surface, outline)) return [];
  const points = containmentPoints(el, surface, outline);
  return points.some((p) => !surface.contains(p)) ? [outside] : [];
}
