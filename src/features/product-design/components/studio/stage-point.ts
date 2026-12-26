import {
  hitTest,
  type DesignElement,
  type PointMm,
  type PrintAreaCode,
  type RectMm,
} from "../../engine";
import type { StudioServices } from "./studio-context";

/**
 * The flat mm point under a client position: `box` is the stage canvas's top-left on screen,
 * `bounds` the surface's flat bounds and `cssPxPerMm` the canvas scale. The one mapping from the
 * pointer to the sheet, used by the overlay's gestures and by a drop on the stage.
 */
export function flatPointAt(
  box: { left: number; top: number } | undefined,
  bounds: RectMm,
  cssPxPerMm: number,
  clientX: number,
  clientY: number,
): PointMm {
  return {
    x: bounds.x + (clientX - (box?.left ?? 0)) / cssPxPerMm,
    y: bounds.y + (clientY - (box?.top ?? 0)) / cssPxPerMm,
  };
}

/** The topmost element of a face under one of its points (flat mm). */
export function elementAt(
  { editor, surfaces, sizer }: Pick<StudioServices, "editor" | "surfaces" | "sizer">,
  code: PrintAreaCode,
  point: PointMm,
): DesignElement | undefined {
  const content = editor.store.getState().document.surfaces[code];
  const surface = surfaces.byCode[code];
  if (!content || !surface) return undefined;
  const id = hitTest(content, surface, sizer, point);
  return content.elements.find((el) => el.id === id);
}
