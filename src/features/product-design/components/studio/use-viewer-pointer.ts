"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";

import {
  facePrinted,
  groupIdOf,
  type DesignElement,
  type PrintAreaCode,
  type ProductViewer,
  type SurfacePoint,
} from "../../engine";
import { canTransform, patchElement } from "./element-actions";
import { nearestOpenPoint } from "./safe-fit";
import { picksElements } from "./selection-frame";
import { dragEdit, NO_GUIDES, press, type DragFrom, type SnapGuides } from "./stage-gesture";
import { elementAt } from "./stage-point";
import { useStudio } from "./studio-context";
import { useTextEditing } from "./text-editing";
import { addsOver, isAddKind } from "./use-place-here";

/** A pointer that moved further than this between press and release was dragging, not clicking. */
const CLICK_SLOP_PX = 5;

/** A place on the page, in CSS px of the window. */
export type ClientPoint = { x: number; y: number };
/**
 * What the pointer is on: the product, which a drag turns, an empty place the tool in hand puts something on, an
 * element to pick, or the selected one, which moves.
 */
type Over = "product" | "place" | "element" | "selected";

type Gesture = DragFrom & {
  pointerId: number;
  gestureId: string;
  /** The element pressed on, selected with its group once the drag begins. */
  pressedId: string;
  moved: boolean;
};

/**
 * The customer's pointer on the 3D product, beside turning it (which the viewer does itself): a click picks the
 * element under it, or tells `onPlace` the place on a face that prints: an empty one, or any with a tool that adds in
 * hand (`addsOver`); what is selected already is dragged along the surface, snapping as on the drawing, one undo step
 * each time; a double click on a text opens it for typing. Anywhere else a drag turns the product; nothing else of this
 * does: what was pressed is in sight. A read-only design is only looked at and picked from.
 */
export function useViewerPointer({
  viewer,
  onPlace,
}: {
  viewer: ProductViewer | null;
  /** A click that is for something new, `null` where nothing may be added; `at` is where on the page. */
  onPlace: ((point: SurfacePoint, at: ClientPoint) => void) | null;
}) {
  const services = useStudio();
  const { editor, surfaces, sizer, template, stageRef } = services;
  const { start: editText } = useTextEditing();
  const pressedAt = useRef<ClientPoint | null>(null);
  /** The element the last click picked: a double click is about that one, wherever a turning product takes it. */
  const picked = useRef<string | null>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const pendingRef = useRef<(ClientPoint & { shift: boolean }) | null>(null);
  const frameRef = useRef<number | null>(null);
  const [guides, setGuides] = useState<SnapGuides>(NO_GUIDES);
  const [over, setOver] = useState<Over>("product");
  const [openFace, setOpenFace] = useState<PrintAreaCode | null>(null);

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  /** The design's point under the pointer and the element there. */
  const read = ({ x, y }: ClientPoint) => {
    const hit = viewer?.pick(x, y);
    const surface = hit ? surfaces.byCode[hit.surfaceCode] : undefined;
    if (!hit || !surface) return null;
    const { surfaceCode: code, u, v } = hit;
    const { x: flatX, y: flatY } = surface.toFlat(u, v);
    const p = { x: flatX, y: flatY };
    return { code, surface, point: { u, v }, p, element: elementAt(services, code, p) };
  };

  type Hit = NonNullable<ReturnType<typeof read>>;

  /** Whether `element` of `code` is what is selected, or in the group that is. */
  const isSelected = (code: PrintAreaCode, element: DesignElement) => {
    const { activeSurface, selectedId, document } = editor.store.getState();
    if (code !== activeSurface || selectedId === null) return false;
    const group = groupIdOf(element);
    const selected = document.surfaces[code]?.elements.find((el) => el.id === selectedId);
    return element.id === selectedId || (group !== undefined && group === groupIdOf(selected));
  };

  /** Whether something new may be put on `code`: on a draft, on a face its print choice prints. */
  const takesNew = (code: PrintAreaCode) => {
    const { readOnly, document } = editor.store.getState();
    if (onPlace === null || readOnly) return false;
    return facePrinted(document.print?.layout, code, template.model.kind);
  };
  /** Whether a click there is for something new. */
  const isPlace = ({ code, element }: Hit) => {
    const { tool } = editor.store.getState();
    const adds = element ? addsOver(tool, element) : isAddKind(tool) || picksElements(tool);
    return adds && takesNew(code);
  };

  const perFrame = (run: () => void) => {
    frameRef.current ??= requestAnimationFrame(() => {
      frameRef.current = null;
      run();
    });
  };

  /** One frame of a drag: the element follows the pointer over its own face, and waits at the edge of it. */
  const step = () => {
    const gesture = gestureRef.current;
    const pointer = pendingRef.current;
    pendingRef.current = null;
    if (!gesture || !pointer) return;
    const hit = viewer?.pick(pointer.x, pointer.y);
    if (hit?.surfaceCode !== gesture.code) return;
    const { x, y } = gesture.surface.toFlat(hit.u, hit.v);
    const { patch, guides: next } = dragEdit(gesture, { x, y, shift: pointer.shift });
    patchElement(editor, gesture, patch, gesture.gestureId);
    setGuides((prev) => (prev.u === next.u && prev.v === next.v ? prev : next));
  };

  const look = (at: ClientPoint) => {
    const hit = read(at);
    const { readOnly, tool } = editor.store.getState();
    const open = hit && isAddKind(tool) && isPlace(hit) ? hit.code : null;
    setOpenFace(open);
    if (open) setOver("place");
    else if (!hit?.element) setOver("product");
    else setOver(!readOnly && isSelected(hit.code, hit.element) ? "selected" : "element");
  };

  const leave = () => {
    pendingRef.current = null;
    setOver("product");
    setOpenFace(null);
  };

  // In the capture phase: the viewer's own handler on the canvas must find the product held already.
  const onPointerDownCapture = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0 || gestureRef.current) return;
    const at = { x: event.clientX, y: event.clientY };
    pressedAt.current = at;
    setOpenFace(null);
    const state = editor.store.getState();
    // The studio's keys (Delete, the arrows, undo) are heard on the drawing's stage: the press itself would take the
    // focus from it again.
    event.preventDefault();
    stageRef.current?.querySelector<HTMLElement>("[role='group']")?.focus({ preventScroll: true });
    if (state.readOnly || state.tool === "brush" || state.tool === "eraser") return;
    const hit = read(at);
    if (!hit?.element || !isSelected(hit.code, hit.element)) return;
    const { drag } = press({
      p: hit.p,
      withHandles: undefined,
      state,
      surfaces,
      sizer,
      pxPerMm: 1,
      hitRadiusPx: 0,
    });
    if (!drag || !canTransform(editor, drag.element)) return;
    viewer?.hold(true);
    gestureRef.current = {
      ...drag,
      pointerId: event.pointerId,
      gestureId: editor.newId(),
      pressedId: hit.element.id,
      moved: false,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const at = { x: event.clientX, y: event.clientY };
    const gesture = gestureRef.current;
    if (!gesture) {
      if (event.buttons === 0) perFrame(() => look(at));
      return;
    }
    if (gesture.pointerId !== event.pointerId) return;
    if (event.pointerType === "mouse" && event.buttons === 0) return end();
    if (!gesture.moved) {
      const from = pressedAt.current ?? at;
      if (Math.hypot(at.x - from.x, at.y - from.y) <= CLICK_SLOP_PX) return;
      gesture.moved = true;
      if (gesture.parts) editor.select(gesture.pressedId, { group: true });
    }
    pendingRef.current = { ...at, shift: event.shiftKey };
    perFrame(step);
  };

  /** Ends the drag under way where it stands. */
  function end() {
    if (!gestureRef.current) return;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    step();
    gestureRef.current = null;
    setGuides(NO_GUIDES);
    viewer?.hold(false);
  }
  const onPointerEnd = (event: PointerEvent<HTMLCanvasElement>) => {
    if (gestureRef.current?.pointerId !== event.pointerId) return;
    end();
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  /** Opens what was picked for typing, a text. */
  const editPicked = () => {
    const { document, activeSurface } = editor.store.getState();
    const { elements = [] } = document.surfaces[activeSurface] ?? {};
    const element = elements.find((el) => el.id === picked.current);
    if (element?.type === "text") editText(element.id);
  };

  const onClick = (event: MouseEvent) => {
    const at = { x: event.clientX, y: event.clientY };
    const from = pressedAt.current;
    pressedAt.current = null;
    if (from && Math.hypot(at.x - from.x, at.y - from.y) > CLICK_SLOP_PX) return;
    if (event.detail > 1 && picked.current !== null) return;
    const hit = read(at);
    picked.current = null;
    if (!hit) return;
    // The face, or the side of a cup, is in sight already: the product stays as it is under the pointer.
    viewer?.hold(true);
    pickAt(hit, at);
    viewer?.hold(false);
  };

  const pickAt = (hit: Hit, at: ClientPoint) => {
    editor.setActiveSurface(hit.code);
    if (isPlace(hit)) {
      editor.select(null);
      onPlace?.(nearestOpenPoint(services, hit.surface, hit.point), at);
      return;
    }
    picked.current = hit.element?.id ?? null;
    editor.select(picked.current);
    if (hit.element && isAddKind(editor.store.getState().tool)) {
      editor.setTool("select");
      editPicked();
    }
  };

  return {
    /** The lines the dragged element snapped to. */
    guides,
    over,
    /** The face under the pointer, while the tool in hand puts something on it. */
    openFace,
    read,
    takesNew,
    handlers: {
      onPointerDownCapture,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onLostPointerCapture: onPointerEnd,
      onPointerLeave: leave,
      onClick,
      onDoubleClick: editPicked,
    },
  };
}
