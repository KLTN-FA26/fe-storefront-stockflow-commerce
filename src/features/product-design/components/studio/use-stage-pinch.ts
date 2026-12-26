"use client";

import { useRef, type PointerEvent } from "react";

import { useStudio } from "./studio-context";
import type { Grip, StageGrip } from "./use-stage-grip";

/** Fingers closer than this when they land count as this far apart, so the zoom ratio stays sane. */
const MIN_SPAN_PX = 24;

type Touch = { x: number; y: number };
/** Two fingers down: `span` and `zoom` are what a spread is measured against, `grip` is what is between them. */
type Pinch = {
  ids: readonly [number, number];
  span: number;
  zoom: number;
  grip: Grip;
};

const measure = (a: Touch, b: Touch) => ({
  mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
  span: Math.hypot(a.x - b.x, a.y - b.y),
});

/**
 * Two-finger pinch zoom and pan of the stage. One finger is the active tool's; the moment a second
 * one lands, anywhere on the stage, the tool's gesture is put down (`onStart`) and the two fingers
 * drive the view instead: their spread sets the editor's zoom (relative to the zoom when they
 * landed) and their midpoint carries the canvas, so the point of the design under the fingers stays
 * under them while the view scrolls. The second finger's press never reaches the tool, and
 * neither does a third. A mouse or a pen is never a finger. A primary finger starts a new touch
 * sequence: fingers whose lift was never reported (the browser took them for scrolling, the page
 * lost focus) are forgotten then, so they cannot turn the next single finger into a pinch.
 *
 * Spread the fingers past the zoom limit and the spread is re-based there, so the zoom answers as
 * soon as they turn back. Returns the handlers for the stage viewport, which must take no touch
 * scrolling of its own (`touch-action: none`).
 */
export function useStagePinch({
  grip: { take, zoomTo },
  onStart,
}: {
  grip: StageGrip;
  onStart: () => void;
}) {
  const { editor } = useStudio();
  const touches = useRef(new Map<number, Touch>());
  const pinch = useRef<Pinch | null>(null);

  const begin = () => {
    const [first, second] = [...touches.current.entries()];
    if (!first || !second) return;
    const { mid, span } = measure(first[1], second[1]);
    pinch.current = {
      ids: [first[0], second[0]],
      span: Math.max(span, MIN_SPAN_PX),
      zoom: editor.store.getState().zoom,
      grip: take(mid.x, mid.y),
    };
    onStart();
  };

  const onPointerDownCapture = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "touch") return;
    if (event.isPrimary) {
      touches.current.clear();
      pinch.current = null;
    }
    touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touches.current.size < 2) return;
    // The second finger (and any further one) is the pinch's, not a press for the tool.
    event.stopPropagation();
    if (!pinch.current) begin();
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const touch = touches.current.get(event.pointerId);
    if (!touch) return;
    touch.x = event.clientX;
    touch.y = event.clientY;

    const now = pinch.current;
    const [a, b] = now?.ids.map((id) => touches.current.get(id)) ?? [];
    if (!now || !a || !b || !now.ids.includes(event.pointerId)) return;
    const { mid, span } = measure(a, b);
    now.grip.x = mid.x;
    now.grip.y = mid.y;

    const wanted = (now.zoom * span) / now.span;
    const applied = zoomTo(wanted, now.grip);
    if (applied !== wanted) {
      now.zoom = applied;
      now.span = Math.max(span, MIN_SPAN_PX);
    }
  };

  const onPointerEnd = (event: PointerEvent<HTMLElement>) => {
    if (!touches.current.delete(event.pointerId)) return;
    if (pinch.current?.ids.includes(event.pointerId)) pinch.current = null;
  };

  return {
    onPointerDownCapture,
    onPointerMove,
    onPointerUp: onPointerEnd,
    onPointerCancel: onPointerEnd,
  };
}
