"use client";

import { useState, type ReactNode, type RefObject } from "react";

import { cn } from "@/lib/cn";

import type { ProductViewer, SurfacePoint } from "../../engine";
import { AddMenu } from "./add-menu";
import { faceName } from "./face-name";
import { useEditorState, useStudio } from "./studio-context";
import { PANEL_BODY } from "./studio-panel-context";
import { useImageDrop } from "./use-image-drop";
import { backdropOf } from "./use-paper-colours";
import { isAddKind, usePlaceHere, type AddKind } from "./use-place-here";
import { useViewerMarks } from "./use-viewer-marks";
import { useViewerPointer, type ClientPoint } from "./use-viewer-pointer";
import { ViewNote, ViewNotes } from "./view-note";

const CURSORS = {
  product: "cursor-grab active:cursor-grabbing",
  place: "cursor-crosshair",
  element: "cursor-pointer",
  selected: "cursor-move",
} as const;

/**
 * The 3D product as something to work on: the canvas `viewer` draws in, what the pointer does on it
 * (`useViewerPointer`), images dropped on it, and the marks over it. A press on an empty place of a draft offers
 * what to put there (`AddMenu`); with a tool in hand that adds things it goes ahead with that. `placing` is off in
 * full screen, where neither the tools nor the text field are on screen. `children` are further lines at its bottom
 * edge.
 */
export function ViewerCanvas({
  canvasRef,
  viewer,
  placing,
  children,
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  viewer: ProductViewer | null;
  placing: boolean;
  children?: ReactNode;
}) {
  const { editor, surfaces, template, stageRef } = useStudio();
  const active = useEditorState((s) => s.activeSurface);
  const { aim, add, refusal } = usePlaceHere();
  const [menu, setMenu] = useState<ClientPoint | null>(null);

  const onPlace = (point: SurfacePoint, at: ClientPoint) => {
    aim(point);
    const { tool } = editor.store.getState();
    if (isAddKind(tool)) return add(tool);
    const box = canvasRef.current?.getBoundingClientRect();
    if (box) setMenu({ x: at.x - box.left, y: at.y - box.top });
  };
  const pick = (kind: AddKind) => {
    setMenu(null);
    add(kind);
  };
  const dismiss = () => {
    setMenu(null);
    editor.setTarget(null);
  };
  /** A text open for typing has the focus by now. Else it goes to the options that opened, or to the drawing's keys. */
  const refocus = () => {
    if (document.activeElement && document.activeElement !== document.body) return;
    const options = isAddKind(editor.store.getState().tool)
      ? document.querySelector<HTMLElement>(`[data-slot="${PANEL_BODY}"]`)
      : null;
    const stage = stageRef.current?.querySelector<HTMLElement>("[role='group']");
    (options ?? stage)?.focus({ preventScroll: true });
  };

  const pointer = useViewerPointer({ viewer, onPlace: placing ? onPlace : null });
  const drop = useImageDrop((x, y) => {
    const hit = pointer.read({ x, y });
    return hit && pointer.takesNew(hit.code) ? { code: hit.code, ...hit.point } : null;
  });
  useViewerMarks({
    viewer,
    canvasRef,
    face: drop.over ?? pointer.openFace,
    landing: drop.over !== null,
    guides: pointer.guides,
  });

  return (
    <div
      className="relative min-h-0 flex-1"
      style={{ backgroundColor: backdropOf(template) ?? undefined }}
      // The product changes its size under the menu, which would point at another place then.
      onWheel={menu ? dismiss : undefined}
      {...drop.handlers}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Mô hình 3D của sản phẩm: kéo để xoay, lăn chuột để phóng to, bấm vào hình để chọn"
        className={cn("absolute inset-0 block size-full touch-none", CURSORS[pointer.over])}
        {...pointer.handlers}
      />
      <AddMenu
        at={menu}
        face={faceName(template.printAreas, surfaces.order, active)}
        onPick={pick}
        onDismiss={dismiss}
        onClosed={refocus}
      />
      <ViewNotes>
        {children}
        <ViewNote
          text={refusal ?? drop.note?.text ?? null}
          problem={refusal !== null || (drop.note?.problem ?? false)}
        />
      </ViewNotes>
    </div>
  );
}
