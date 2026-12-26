"use client";

import type { RefObject } from "react";

import { both } from "./both";
import { useStageGrip } from "./use-stage-grip";
import { useStagePan } from "./use-stage-pan";
import { useStagePinch } from "./use-stage-pinch";
import { useStageWheel } from "./use-stage-wheel";

/**
 * Every way the customer moves and zooms the drawing in the stage's view: the mouse wheel, a drag with the mouse, two
 * fingers and the zoom buttons. `onPinch` puts down what the tool is doing; `holdsAt` says whether a drag from there
 * moves something on the sheet. `grabView` takes the presses the tool has no use for.
 */
export function useStageNavigation({
  viewportRef,
  canvasRef,
  zoom,
  holdsAt,
  onPinch,
}: {
  viewportRef: RefObject<HTMLElement | null>;
  canvasRef: RefObject<HTMLElement | null>;
  zoom: number;
  holdsAt: (clientX: number, clientY: number) => boolean;
  onPinch: () => void;
}) {
  const grip = useStageGrip({ viewportRef, canvasRef, zoom });
  const pinch = useStagePinch({ grip, onStart: onPinch });
  const pan = useStagePan({ viewportRef, zoom, grip, holdsAt });
  useStageWheel({ viewportRef, grip });

  return {
    grabView: pan.grab,
    cursor: pan.cursor,
    /** Zooms about the middle of what is in view. */
    zoomTo(next: number) {
      const view = viewportRef.current;
      if (!view) return;
      const { left, top } = view.getBoundingClientRect();
      grip.zoomTo(next, grip.take(left + view.clientWidth / 2, top + view.clientHeight / 2));
    },
    handlers: {
      ...pan.handlers,
      onPointerDownCapture: both(pinch.onPointerDownCapture, pan.handlers.onPointerDownCapture),
      onPointerMove: both(pinch.onPointerMove, pan.handlers.onPointerMove),
      onPointerUp: both(pinch.onPointerUp, pan.handlers.onPointerUp),
      onPointerCancel: both(pinch.onPointerCancel, pan.handlers.onPointerCancel),
    },
  };
}
