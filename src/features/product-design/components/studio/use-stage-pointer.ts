"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";

import { hitTest, type PointMm } from "../../engine";
import { canTransform, patchElement } from "./element-actions";
import { selectionAt } from "./selection";
import { picksElements, showsHandles } from "./selection-frame";
import {
  dragEdit,
  NO_GUIDES,
  press,
  type DragFrom,
  type SnapGuides,
  type StagePointer,
} from "./stage-gesture";
import { useStudio } from "./studio-context";
import type { GrabView } from "./use-stage-pan";

/** How far the pointer goes, in CSS px, before a press that may be a click (on a text of a group, on nothing) drags. */
export const DRAG_START_PX = 3;

type Gesture = DragFrom & {
  pointerId: number;
  gestureId: string;
  /** The text of a group the press is on, while it may still be a click on that text. */
  tap?: { id: string; x: number; y: number } | undefined;
};

/**
 * Pointer gestures of the select tool on the stage overlay (`stage-gesture.ts`): a press selects
 * the topmost element under it and drags it, and a text of a group drags the whole group while a click selects the text
 * alone; a press on a corner handle scales (ratio kept; Shift
 * resizes an image freely) and on the rotate handle turns (Shift: 15° steps). The pointer is
 * captured, edits are applied at most once per animation frame (the last one on release), and one
 * gesture is one undo step. Nothing moves while read-only or for a locked element. A double click
 * on a text hands it to `onEditText` (the inline editor). `end` stops a drag under way where it
 * stands, as a second finger landing does (a pinch or a pan is not a drag). A drag whose pointer
 * capture is lost, or a mouse that moves with no button held (released outside the window, where
 * no `pointerup` came), ends the same way instead of sticking to the pointer. A press that has
 * nothing to move is `grabView`'s, which moves the view by it: on nothing at all, what is selected
 * is let go of by a mere click.
 *
 * `toFlat` maps a pointer's client coordinates to flat mm; `pxPerMm` and `hitRadiusPx` size the
 * handles as the overlay draws them; `onActivate` focuses the stage.
 */
export function useStagePointer({
  toFlat,
  pxPerMm,
  hitRadiusPx,
  onActivate,
  onEditText,
  grabView,
}: {
  toFlat: (clientX: number, clientY: number) => PointMm;
  pxPerMm: number;
  hitRadiusPx: number;
  onActivate: () => void;
  onEditText: (id: string) => void;
  grabView: GrabView;
}) {
  const { editor, surfaces, sizer } = useStudio();
  const gestureRef = useRef<Gesture | null>(null);
  const pendingRef = useRef<StagePointer | null>(null);
  const frameRef = useRef<number | null>(null);
  const [guides, setGuides] = useState<SnapGuides>(NO_GUIDES);

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  const step = () => {
    const gesture = gestureRef.current;
    const pointer = pendingRef.current;
    pendingRef.current = null;
    if (!gesture || !pointer) return;
    const { patch, guides: next } = dragEdit(gesture, pointer);
    patchElement(editor, gesture, patch, gesture.gestureId);
    setGuides((prev) => (prev.u === next.u && prev.v === next.v ? prev : next));
  };

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    const state = editor.store.getState();
    if (event.button !== 0 || !picksElements(state.tool) || gestureRef.current) return;
    if (!surfaces.byCode[state.activeSurface]) return;
    event.preventDefault();
    onActivate();
    const content = state.document.surfaces[state.activeSurface];
    if (!content) return;

    const selected = selectionAt({ surfaces, sizer }, state, state.selectedId, state.groupSelected);
    const { select, drag } = press({
      p: toFlat(event.clientX, event.clientY),
      withHandles: selected && showsHandles(selected.element, state) ? selected : undefined,
      state,
      surfaces,
      sizer,
      pxPerMm,
      hitRadiusPx,
    });
    if (select === null) return grabView(event, () => editor.select(null));
    const moves = drag !== null && canTransform(editor, drag.element);
    // A press on the selected group keeps it selected until it proves to be a click on one of its texts.
    const inGroup =
      moves && state.groupSelected && selected?.element.id === drag.element.id && drag.parts;
    if (select !== undefined && !inGroup) editor.select(select);
    if (!moves) return grabView(event);
    gestureRef.current = {
      ...drag,
      pointerId: event.pointerId,
      gestureId: editor.newId(),
      tap: drag.parts && select ? { id: select, x: event.clientX, y: event.clientY } : undefined,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== event.pointerId) return;
    if (event.pointerType === "mouse" && event.buttons === 0) return onPointerEnd(event);
    const { tap } = gesture;
    if (tap) {
      if (Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < DRAG_START_PX) return;
      gesture.tap = undefined;
      editor.select(tap.id, { group: true });
    }
    pendingRef.current = { ...toFlat(event.clientX, event.clientY), shift: event.shiftKey };
    frameRef.current ??= requestAnimationFrame(() => {
      frameRef.current = null;
      step();
    });
  };

  /** Ends the drag under way where it stands: what was moved so far stays, as one undo step. */
  const end = () => {
    if (!gestureRef.current) return;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    step();
    const { tap } = gestureRef.current;
    if (tap) editor.select(tap.id);
    gestureRef.current = null;
    setGuides(NO_GUIDES);
  };

  function onPointerEnd(event: PointerEvent<SVGSVGElement>) {
    if (gestureRef.current?.pointerId !== event.pointerId) return;
    end();
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  }

  /** The capture went elsewhere (or the overlay lost it) without a `pointerup`: stop where it is. */
  const onLostPointerCapture = (event: PointerEvent<SVGSVGElement>) => {
    if (gestureRef.current?.pointerId === event.pointerId) end();
  };

  const onDoubleClick = (event: MouseEvent<SVGSVGElement>) => {
    const state = editor.store.getState();
    const surface = surfaces.byCode[state.activeSurface];
    const content = state.document.surfaces[state.activeSurface];
    if (!picksElements(state.tool) || !surface || !content) return;
    const id = hitTest(content, surface, sizer, toFlat(event.clientX, event.clientY));
    const hit = content.elements.find((element) => element.id === id);
    if (hit?.type === "text") onEditText(hit.id);
  };

  return {
    guides,
    end,
    handlers: {
      onDoubleClick,
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onLostPointerCapture,
    },
  };
}
