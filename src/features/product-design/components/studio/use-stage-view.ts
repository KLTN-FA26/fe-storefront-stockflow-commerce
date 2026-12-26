"use client";

import { useEffect, useMemo, useState } from "react";

import {
  elementOutline,
  frameSides,
  frameView,
  type DesignElement,
  type PointMm,
  type RectMm,
} from "../../engine";
import { useEditorState, useStudio } from "./studio-context";
import { choiceFrames } from "./studio-paint";

import type { PrintSurface } from "../../engine/surfaces/types";
import type { StudioServices } from "./studio-context";

const within = ({ x, y }: PointMm, box: RectMm): boolean =>
  x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;

/** Whether any of the element's outline lies over `view` (its bounding box meets it). */
function shows(
  el: DesignElement,
  surface: PrintSurface,
  sizer: StudioServices["sizer"],
  view: RectMm,
): boolean {
  const points = elementOutline(el, surface, sizer(el));
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return (
    Math.max(...xs) >= view.x &&
    Math.min(...xs) <= view.x + view.width &&
    Math.max(...ys) >= view.y &&
    Math.min(...ys) <= view.y + view.height
  );
}

/**
 * The views of the active surface the stage shows one at a time (`frameView`, one per frame: one side has one, two
 * sides a "Mặt trước" / "Mặt sau" each); none (`[]`) when the stage shows the whole surface. Follows the print choice:
 * another layout or method is other frames.
 */
export function useFrameViews(): { surface: PrintSurface | undefined; views: RectMm[] } {
  const { editor, surfaces, printConfig, template } = useStudio();
  const active = useEditorState((s) => s.activeSurface);
  const print = useEditorState((s) => s.document.print);
  const surface = surfaces.byCode[active];
  const views = useMemo(() => {
    if (!surface || !print) return [];
    const frames = choiceFrames({ editor, printConfig, template }, surface);
    return Array.from({ length: frameSides(surface, frames) }, (_, side) =>
      frames ? frameView(surface, frames, { side }) : null,
    ).filter((view): view is RectMm => view !== null);
  }, [surface, print, editor, printConfig, template]);
  return { surface, views };
}

/**
 * What the editor's stage shows of the active surface (owner decision 2026-12-21): a cup printed in frames shows one
 * frame at a time (`side`, the editor's `frameSide`), every other choice the whole surface. "Xem cả vòng ly" (`whole`)
 * shows the whole surface anyway. `hidden` counts the visible elements outside every frame's view, which the customer
 * would not see; one selected (an issue located, a layer picked) turns the stage to the frame it lies in, or opens the
 * whole surface when it lies in none. A point the customer picks on the 3D product turns it to that frame as well.
 */
export function useStageView() {
  const { editor, sizer } = useStudio();
  const content = useEditorState((s) => s.document.surfaces[s.activeSurface]);
  const frameSide = useEditorState((s) => s.frameSide);
  const [whole, setWhole] = useState(false);
  const { surface, views } = useFrameViews();
  const side = Math.min(frameSide, Math.max(views.length - 1, 0));
  const view = views[side] ?? null;

  const visible = (content?.elements ?? []).filter((el) => !el.hidden);
  const hidden = surface
    ? visible.filter((el) => views.length > 0 && !views.some((v) => shows(el, surface, sizer, v)))
        .length
    : 0;

  useEffect(() => {
    if (!surface || views.length === 0) return;
    return editor.store.subscribe((state, prev) => {
      if (state.target && state.target !== prev.target) {
        const { x, y } = surface.toFlat(state.target.u, state.target.v);
        const at = views.findIndex((v) => within({ x, y }, v));
        if (at >= 0) editor.setFrameSide(at);
      }
      if (state.selectedId === prev.selectedId || state.selectedId === null) return;
      const el = state.document.surfaces[state.activeSurface]?.elements.find(
        (e) => e.id === state.selectedId,
      );
      if (!el) return;
      const current = views[Math.min(state.frameSide, views.length - 1)];
      if (current && shows(el, surface, sizer, current)) return;
      const other = views.findIndex((v) => shows(el, surface, sizer, v));
      if (other >= 0) editor.setFrameSide(other);
      else setWhole(true);
    });
  }, [editor, surface, sizer, views]);

  return {
    /** The flat box the stage draws: the frame's view, or the whole surface. */
    bounds: view && !whole ? view : surface?.flatBounds,
    /** The print choice has a frame view: the stage offers "Xem cả vòng ly" / "Chỉ ô in". */
    framed: view !== null,
    /** The frame shown (0 the front) and how many there are (two sides: 2, a tab each). */
    side,
    sides: views.length,
    whole,
    setWhole,
    hidden,
  };
}
