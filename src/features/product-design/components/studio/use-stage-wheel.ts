"use client";

import { useEffect, useEffectEvent, useRef, type RefObject } from "react";

import { useStudio } from "./studio-context";
import type { Grip, StageGrip } from "./use-stage-grip";

/** Px in one of what a wheel counts in, by `deltaMode`: px, lines, pages. */
const UNIT_PX = [1, 25, 500] as const;
const NOTCH_PX = 100;
/** How far a px zooms, as a power of two (the steps of d3-zoom): a notch makes the drawing 15 % larger. */
const POWER_PER_PX = 0.002;
/** A pinch on a touchpad reaches the page as a wheel with Ctrl held, in turns about ten times as small. */
const PINCH_GAIN = 10;

const inPx = (delta: number, deltaMode: number) => delta * (UNIT_PX[deltaMode] ?? 1);

/** How far a turn zooms, as a power of two. */
function powerOf(px: number, isPinch: boolean): number {
  if (!isPinch) return -px * POWER_PER_PX;
  // Ctrl may as well be held with a real wheel, as for the browser's own zoom: a notch of it is one notch here too.
  return -Math.min(Math.max(px * PINCH_GAIN, -NOTCH_PX), NOTCH_PX) * POWER_PER_PX;
}

/** The zoom after a turn. The whole drawing in view is a stop on the way: not turned past, nor missed by a rounding. */
function zoomAfter(zoom: number, power: number): number {
  const next = zoom * 2 ** power;
  return (zoom - 1) * (next - 1) < 0 || Math.abs(next - 1) < 1e-6 ? 1 : next;
}

/**
 * The mouse wheel over the stage zooms the drawing about the point under the pointer, once a frame however often it
 * turns in it. The page neither scrolls nor zooms under it. Turned sideways (with Shift, or a swipe on a touchpad) it
 * moves the view, as it does everywhere else.
 */
export function useStageWheel({
  viewportRef,
  grip: { take, zoomTo },
}: {
  viewportRef: RefObject<HTMLElement | null>;
  grip: StageGrip;
}) {
  const { editor } = useStudio();
  /** What has been turned since the last frame, and where the pointer is. */
  const turned = useRef<{ power: number; grip: Grip } | null>(null);
  const frame = useRef<number | null>(null);

  const onWheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault();
    const { deltaMode } = event; // read first: Firefox counts in px for a page that does not ask
    const across = inPx(event.deltaX, deltaMode);
    const down = inPx(event.deltaY, deltaMode);
    if (Math.abs(across) > Math.abs(down)) {
      if (viewportRef.current) viewportRef.current.scrollLeft += across;
      return;
    }
    turned.current = {
      power: (turned.current?.power ?? 0) + powerOf(down, event.ctrlKey),
      grip: take(event.clientX, event.clientY),
    };
    frame.current ??= requestAnimationFrame(() => {
      frame.current = null;
      const turn = turned.current;
      turned.current = null;
      if (turn) zoomTo(zoomAfter(editor.store.getState().zoom, turn.power), turn.grip);
    });
  });

  useEffect(() => {
    const view = viewportRef.current;
    if (!view) return;
    // Not `onWheel`: React listens for it passively, and the page would scroll and zoom as well.
    view.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      view.removeEventListener("wheel", onWheel);
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
    };
  }, [viewportRef]);
}
