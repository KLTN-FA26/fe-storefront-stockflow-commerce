"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, type RefObject } from "react";

import { useStudio } from "./studio-context";

/**
 * A point of the drawing and the place on the page it is held at: `fx` and `fy` are fractions of the canvas's box, which
 * do not change with the zoom; `x` and `y` are CSS px of the window, and go with the pointer.
 */
export type Grip = { readonly fx: number; readonly fy: number; x: number; y: number };

export type StageGrip = {
  /** The point of the drawing that is at (`x`, `y`) now: the very one last held there, while it still is. */
  take(x: number, y: number): Grip;
  /** Scrolls the view so that the grip's point is where the grip is. */
  hold(grip: Grip): void;
  /** Zooms with the grip's point kept where the grip is; answers the zoom the editor allows. */
  zoomTo(zoom: number, grip: Grip): number;
};

/** How far from its place, in CSS px, a point is still where it was put: a view scrolls by whole px of the screen. */
const SCROLL_SLACK_PX = 2;

/** The box of the canvas on the page, once it has one. */
function boxOf(canvas: HTMLElement | null): DOMRect | null {
  const box = canvas?.getBoundingClientRect();
  return box && box.width > 0 && box.height > 0 ? box : null;
}

/** How far the grip's point is from where the grip is, in CSS px, with the canvas at `box`. */
const offsetOf = ({ fx, fy, x, y }: Grip, box: DOMRect) => ({
  dx: box.left + fx * box.width - x,
  dy: box.top + fy * box.height - y,
});

/**
 * What moves and zooms the stage's view does it by a point of the drawing: two fingers by the one between them, the
 * wheel and the mouse by the one under the pointer, the zoom buttons by the one in the middle. The scroll of a zoom
 * catches up once the new size has been laid out (`zoom` is the editor's, read by the stage).
 */
export function useStageGrip({
  viewportRef,
  canvasRef,
  zoom,
}: {
  viewportRef: RefObject<HTMLElement | null>;
  canvasRef: RefObject<HTMLElement | null>;
  zoom: number;
}): StageGrip {
  const { editor } = useStudio();
  const held = useRef<Grip | null>(null);
  /** What to hold once the zoom on its way to the DOM has been laid out. */
  const settling = useRef<Grip | null>(null);

  const take = useCallback(
    (x: number, y: number): Grip => {
      const box = boxOf(canvasRef.current);
      if (!box) return { fx: 0.5, fy: 0.5, x, y };
      const last = held.current;
      if (last?.x === x && last.y === y) {
        // Read anew at every turn of the wheel, the point would creep away by what each scroll falls short of it.
        const { dx, dy } = offsetOf(last, box);
        if (Math.hypot(dx, dy) < SCROLL_SLACK_PX) return { ...last };
      }
      return { fx: (x - box.left) / box.width, fy: (y - box.top) / box.height, x, y };
    },
    [canvasRef],
  );

  const hold = useCallback(
    (grip: Grip) => {
      const view = viewportRef.current;
      const box = boxOf(canvasRef.current);
      if (!view || !box) return;
      const { dx, dy } = offsetOf(grip, box);
      view.scrollLeft += dx;
      view.scrollTop += dy;
      held.current = grip;
    },
    [viewportRef, canvasRef],
  );

  useLayoutEffect(() => {
    const grip = settling.current;
    settling.current = null;
    if (grip) hold(grip);
  }, [zoom, hold]);

  const zoomTo = useCallback(
    (wanted: number, grip: Grip) => {
      const before = editor.store.getState().zoom;
      editor.setZoom(wanted);
      const applied = editor.store.getState().zoom;
      if (applied !== before) settling.current = grip;
      if (!settling.current) hold(grip);
      return applied;
    },
    [editor, hold],
  );

  return useMemo(() => ({ take, hold, zoomTo }), [take, hold, zoomTo]);
}
