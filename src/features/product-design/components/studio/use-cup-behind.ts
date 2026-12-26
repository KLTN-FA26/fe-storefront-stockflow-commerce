"use client";

import { useMemo } from "react";

import { cupBehind, unionRect, type RectMm } from "../../engine";
import { windowPath, type PrintFrames } from "../../engine/surfaces/print-frames";
import type { PrintSurface } from "../../engine/surfaces/types";
import { useProductPicture } from "./product-picture";
import { useEditorState, useStudio } from "./studio-context";
import { choiceFrames } from "./studio-paint";
import type { useStageView } from "./use-stage-view";

/** The flat box of each place the choice prints: its frames, or the whole print area. */
function printedBoxes(surface: PrintSurface, frames: PrintFrames | null): RectMm[] {
  if (!frames?.framed) return [surface.areaBounds];
  return frames.windows.map((w) => {
    const [from, to] = [surface.toFlat(w.u0, w.v0), surface.toFlat(w.u1, w.v1)];
    return { x: from.x, y: from.y, width: to.x - from.x, height: to.y - from.y };
  });
}

/**
 * The cup behind the stage's frame (owner decision 2026-12-26), or null when there is none to show: no picture yet, a
 * bag, a print laid out as a fan, both sides of a cup at once. `bounds` is what the stage then shows: its own view and the whole cup.
 */
export function useCupBehind(stage: ReturnType<typeof useStageView>) {
  const { editor, surfaces, printConfig, template } = useStudio();
  const { picture } = useProductPicture();
  const surface = surfaces.byCode[useEditorState((s) => s.activeSurface)];
  const print = useEditorState((s) => s.document.print);
  const { bounds, side, whole, framed } = stage;
  const shown = framed && !whole ? side : null;

  return useMemo(() => {
    const { model } = template;
    if (!picture || !surface || !bounds || model.kind !== "parametric-cup") return null;
    // `print` is the choice the frames are read for.
    const frames = print ? choiceFrames({ editor, printConfig, template }, surface) : null;
    // Both sides at once: the cup would stand between them, at neither.
    if (shown === null && frames && frames.windows.length > 1) return null;
    const cup = cupBehind({ model, surface, frames, side: shown, extent: picture.extent });
    if (!cup) return null;
    return {
      url: picture.url,
      cup,
      bounds: unionRect(bounds, cup),
      sheets: printedBoxes(surface, frames),
      paint: {
        printed: frames?.framed
          ? frames.windows.flatMap((w) => windowPath(surface, w))
          : surface.outline(),
        areaLine: shown === null,
      },
    };
  }, [picture, surface, bounds, print, editor, printConfig, template, shown]);
}
