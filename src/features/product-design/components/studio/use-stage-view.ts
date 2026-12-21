"use client";

import { useEffect, useMemo, useState } from "react";

import { elementOutline, frameView, type DesignElement, type RectMm } from "../../engine";
import { useEditorState, useStudio } from "./studio-context";
import { choiceFrames } from "./studio-paint";

import type { PrintSurface } from "../../engine/surfaces/types";
import type { StudioServices } from "./studio-context";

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
 * What the editor's stage shows of the active surface (owner decision 2026-12-21): a cup printed on one side shows its
 * frame only (`frameView`), every other choice the whole surface. "Xem cả vòng ly" (`whole`) shows the whole surface
 * anyway. `hidden` counts the visible elements wholly outside the frame's view, which the customer would not see; one
 * of them selected (an issue located, a layer picked) opens the whole surface so it shows.
 */
export function useStageView() {
  const services = useStudio();
  const { editor, surfaces, sizer } = services;
  const active = useEditorState((s) => s.activeSurface);
  const print = useEditorState((s) => s.document.print);
  const content = useEditorState((s) => s.document.surfaces[s.activeSurface]);
  const [whole, setWhole] = useState(false);

  const surface = surfaces.byCode[active];
  const { printConfig, template } = services;
  // Follows the print choice (`print`): another layout or method is another frame.
  const view = useMemo(() => {
    if (!surface || !print) return null;
    const frames = choiceFrames({ editor, printConfig, template }, surface);
    return frames ? frameView(surface, frames) : null;
  }, [surface, print, editor, printConfig, template]);
  const visible = (content?.elements ?? []).filter((el) => !el.hidden);
  const hidden =
    surface && view ? visible.filter((el) => !shows(el, surface, sizer, view)).length : 0;

  useEffect(() => {
    if (!surface || !view) return;
    return editor.store.subscribe((state, prev) => {
      if (state.selectedId === prev.selectedId || state.selectedId === null) return;
      const el = state.document.surfaces[state.activeSurface]?.elements.find(
        (e) => e.id === state.selectedId,
      );
      if (el && !shows(el, surface, sizer, view)) setWhole(true);
    });
  }, [editor, surface, sizer, view]);

  return {
    /** The flat box the stage draws: the frame's view, or the whole surface. */
    bounds: view && !whole ? view : surface?.flatBounds,
    /** The print choice has a frame view: the stage offers "Xem cả vòng ly" / "Chỉ ô in". */
    framed: view !== null,
    whole,
    setWhole,
    hidden,
  };
}
