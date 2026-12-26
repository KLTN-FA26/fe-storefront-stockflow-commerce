"use client";

import { useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from "react";

import { cn } from "@/lib/cn";

import { picksElements } from "./selection-frame";
import { useEditorState, useStudio } from "./studio-context";
import { useSpaceHeld } from "./use-space-held";
import type { Grip, StageGrip } from "./use-stage-grip";
import { DRAG_START_PX } from "./use-stage-pointer";

/** `PointerEvent.button` of the wheel pressed down. */
const MIDDLE_BUTTON = 1;

type Press = {
  pointerId: number;
  /** The point of the drawing under the pointer; where it was pressed, until it moves. */
  grip: Grip;
  moves: boolean;
  onClick?: (() => void) | undefined;
};

/** Takes a press on nothing its tool can move: a drag moves the view by it, and `onClick` is what a mere click does. */
export type GrabView = (event: PointerEvent, onClick?: () => void) => void;

const isFinger = (event: PointerEvent) => event.pointerType === "touch";
/** What is in the view covers all of it: a press on the view itself is one on its scrollbars. */
const isOnScrollbar = (event: PointerEvent) => event.target === event.currentTarget;
const isOnHandle = ({ target }: PointerEvent) =>
  target instanceof Element && target.closest("[data-handle]") !== null;

/**
 * Moves the stage's view with the mouse, by the point of the drawing under it, while the drawing is larger than the
 * view: with the middle button, or Space and the left one, whatever the tool; and with a tool that takes hold of what is
 * on the sheet, by any place that has nothing for it to move (`holdsAt`), where only a click still lets go of what is
 * selected. A finger is the tool's, and two are the pinch's (`useStagePinch`).
 */
export function useStagePan({
  viewportRef,
  zoom,
  grip: { take, hold },
  holdsAt,
}: {
  viewportRef: RefObject<HTMLElement | null>;
  zoom: number;
  grip: StageGrip;
  /** Whether a drag from there, a place on the page over the sheet, moves something on it. */
  holdsAt: (clientX: number, clientY: number) => boolean;
}) {
  const { editor } = useStudio();
  const picks = useEditorState((s) => picksElements(s.tool));
  const press = useRef<Press | null>(null);
  /** The click that ends a press of the hand is not one of the tool's. */
  const swallowsClick = useRef(false);
  const [isMoving, setMoving] = useState(false);
  const [isOverGround, setOverGround] = useState(false);
  const isSpaceHeld = useSpaceHeld(viewportRef);
  /** All of the drawing is in view at 1: there is nowhere to move it to. */
  const isLarger = zoom > 1;

  const pressOf = (event: PointerEvent, onClick?: () => void): Press => ({
    pointerId: event.pointerId,
    grip: take(event.clientX, event.clientY),
    moves: false,
    onClick,
  });
  const start = (held: Press) => {
    held.moves = true;
    swallowsClick.current = true;
    viewportRef.current?.setPointerCapture?.(held.pointerId);
    setMoving(true);
  };
  const end = () => {
    press.current = null;
    setMoving(false);
  };

  const grab: GrabView = (event, onClick) => {
    if (isLarger && !isFinger(event)) press.current = pressOf(event, onClick);
    else onClick?.();
  };

  const onPointerDownCapture = (event: PointerEvent<HTMLElement>) => {
    end(); // one that was let go of out of sight is over by now
    swallowsClick.current = false;
    const isHand = event.button === MIDDLE_BUTTON || (event.button === 0 && isSpaceHeld);
    if (!isHand || isFinger(event) || isOnScrollbar(event)) return;
    event.stopPropagation(); // the tool is put aside: it is not pressed with
    press.current = pressOf(event);
    start(press.current);
  };

  /** Beside the sheet: a press on it has been dealt with there by now, and one in its text field is the field's. */
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (!picks || event.defaultPrevented || event.button !== 0) return;
    if (isFinger(event) || isOnScrollbar(event)) return;
    if (event.target instanceof HTMLTextAreaElement) return;
    viewportRef.current?.focus({ preventScroll: true });
    grab(event, () => editor.select(null));
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const { clientX: x, clientY: y } = event;
    const held = press.current;
    if (!held) {
      if (isFinger(event) || event.buttons !== 0) return;
      const isOnSheet = event.target instanceof SVGElement;
      return setOverGround(!isOnHandle(event) && !(isOnSheet && holdsAt(x, y)));
    }
    if (held.pointerId !== event.pointerId) return;
    // Let go of outside the window, from where no `pointerup` came.
    if (event.buttons === 0) return end();
    if (!held.moves) {
      if (Math.hypot(x - held.grip.x, y - held.grip.y) < DRAG_START_PX) return;
      start(held);
    }
    held.grip.x = x;
    held.grip.y = y;
    hold(held.grip);
  };

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const held = press.current;
    if (held?.pointerId !== event.pointerId) return;
    end();
    if (!held.moves) held.onClick?.();
  };
  const onPointerLost = (event: PointerEvent<HTMLElement>) => {
    if (press.current?.pointerId === event.pointerId) end();
  };

  /** What the browser would do with the press: scroll with the middle button, select text, move the focus. */
  const onMouseDown = (event: MouseEvent) => {
    if (press.current) event.preventDefault();
  };
  const onClickCapture = (event: MouseEvent) => {
    if (swallowsClick.current) event.stopPropagation();
    swallowsClick.current = false;
  };

  return {
    grab,
    cursor: cn(
      isLarger && picks && isOverGround && "cursor-grab",
      // Over what the tool, or a handle of what is selected, shows by itself.
      isSpaceHeld && "cursor-grab **:cursor-grab",
      isMoving && "cursor-grabbing **:cursor-grabbing",
    ),
    handlers: {
      onPointerDownCapture,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerLost,
      onLostPointerCapture: onPointerLost,
      onMouseDown,
      onClickCapture,
    },
  };
}
