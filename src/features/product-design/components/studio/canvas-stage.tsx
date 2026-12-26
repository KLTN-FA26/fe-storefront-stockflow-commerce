"use client";

import { useCallback, useId, useRef, type MouseEvent, type ReactNode } from "react";

import { cn } from "@/lib/cn";

import { CupBackdrop } from "./cup-backdrop";
import { canTransform } from "./element-actions";
import { InteractionOverlay, type OverlayHandle } from "./interaction-overlay";
import { fitScale, roomAround } from "./stage-fit";
import { StageHint } from "./stage-hint";
import { hasCoarsePointer, stagePxPerMm } from "./stage-resolution";
import { useEditorState, useStudio } from "./studio-context";
import { nearestOpenPoint } from "./safe-fit";
import { TextEditOverlay } from "./text-edit-overlay";
import { StageZoomBar } from "./stage-zoom-bar";
import { StartGuide } from "./start-guide";
import { useStageNavigation } from "./use-stage-navigation";
import { useStageView } from "./use-stage-view";
import { useStudioShortcuts } from "./use-studio-shortcuts";
import { elementAt, flatPointAt } from "./stage-point";
import { useImageDrop } from "./use-image-drop";
import { useCupBehind } from "./use-cup-behind";
import { backdropOf, usePaperColours } from "./use-paper-colours";
import { useTextEditing } from "./text-editing";
import { addsOver, isAddKind, usePlaceHere } from "./use-place-here";
import { useElementSize, useSurfacePaint } from "./use-surface-paint";
import { ViewNote, ViewNotes } from "./view-note";

/**
 * The 2D editor view of the active print area: its dieline at `fitScale × zoom` (the canvas bitmap at device
 * resolution, within the edge and area caps of `stagePxPerMm`), with the product and print-area guides, the
 * selection overlay and the zoom controls; the cup itself lies behind a print laid out as a rectangle
 * (`useCupBehind`). The stage takes the studio's keyboard shortcuts while focus is inside
 * it; its view is focusable for that. The wheel zooms and a drag moves the view (`useStageNavigation`); on a touch
 * screen one finger is the tool's and two do both, so the view takes no touch scrolling of its own. `note` is a line
 * about the sizes, over the zoom controls: those stay in line with the 3D view's.
 */
export function CanvasStage({ note }: { note?: ReactNode }) {
  const services = useStudio();
  const { editor, surfaces, template, stageRef } = services;
  const active = useEditorState((s) => s.activeSurface);
  const zoom = useEditorState((s) => s.zoom);
  const count = useEditorState((s) => s.document.surfaces[s.activeSurface]?.elements.length ?? 0);
  const roomRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<OverlayHandle>(null);
  // Around the view, not the view's own: that gives up room to its scrollbars once the drawing is larger, and the
  // drawing would change its size with them.
  const room = useElementSize(roomRef);
  const keysId = useId();
  useStudioShortcuts(stageRef);
  const focusStage = useCallback(() => viewportRef.current?.focus({ preventScroll: true }), []);

  // A cup on one side shows its frame only; "Xem cả vòng ly" the whole surface (owner decision 2026-12-21).
  const stage = useStageView();
  const behind = useCupBehind(stage);
  const bounds = behind?.bounds ?? stage.bounds;
  const fit = bounds ? fitScale(room, bounds) : 0;
  const cssPxPerMm = fit * zoom;
  const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const pxPerMm = bounds
    ? stagePxPerMm({ cssPxPerMm, dpr, bounds, coarsePointer: hasCoarsePointer() })
    : 0;
  const paper = usePaperColours();
  // A cup one sees through stands against the 3D view's ground, all of it: under the frame alone it would look printed.
  const ground = behind ? backdropOf(template) : null;
  useSurfacePaint(
    canvasRef,
    active,
    "editor",
    pxPerMm,
    // Under the cup's picture the stock's colour is the backdrop's: on the canvas it would cover the cup.
    behind ? null : (paper[active] ?? null),
    behind || (stage.framed && !stage.whole) ? (bounds ?? null) : null,
    behind?.paint ?? null,
  );

  /** The active face's point under a place on the page. */
  const pointAt = (clientX: number, clientY: number) => {
    const surface = surfaces.byCode[active];
    if (!surface || !bounds || !(cssPxPerMm > 0)) return null;
    const box = canvasRef.current?.getBoundingClientRect();
    const flat = flatPointAt(box, bounds, cssPxPerMm, clientX, clientY);
    return { code: active, surface, flat, ...surface.fromFlat(flat.x, flat.y) };
  };
  const drop = useImageDrop(pointAt);
  const view = useStageNavigation({
    viewportRef,
    canvasRef,
    zoom,
    holdsAt(clientX, clientY) {
      const at = pointAt(clientX, clientY);
      const element = at && elementAt(services, at.code, at.flat);
      return !!element && canTransform(editor, element);
    },
    onPinch: () => overlayRef.current?.cancelGesture(),
  });
  const { aim, add, refusal } = usePlaceHere();
  const { start: editText } = useTextEditing();
  // With a tool that adds things in hand, a click on the sheet says where, as one on the 3D product does.
  const onClick = (event: MouseEvent) => {
    const { tool, readOnly } = editor.store.getState();
    const at = pointAt(event.clientX, event.clientY);
    // A click in the text field that lies on the sheet is the field's.
    if (!at || readOnly || !isAddKind(tool) || event.target instanceof HTMLTextAreaElement) return;
    const element = elementAt(services, at.code, at.flat);
    if (element && !addsOver(tool, element)) {
      editor.select(element.id);
      editor.setTool("select");
      editText(element.id);
      return;
    }
    editor.select(null);
    aim(nearestOpenPoint(services, at.surface, at));
    add(tool);
  };

  const name = template.printAreas.find((area) => area.code === active)?.name ?? active;

  return (
    <div ref={stageRef} className="flex min-h-0 flex-1 flex-col">
      {/* A file dropped on the guide lands on the sheet under it. */}
      <div
        ref={roomRef}
        className="relative flex min-h-0 flex-1 flex-col lg:min-h-80"
        {...drop.handlers}
      >
        <div
          ref={viewportRef}
          tabIndex={0}
          role="group"
          aria-label={`Khung vẽ ${name}`}
          aria-describedby={keysId}
          className={cn(
            "bg-bg-subtle focus-visible:ring-accent relative min-h-0 flex-1 touch-none overflow-auto outline-none [overflow-anchor:none] focus-visible:ring-2 focus-visible:ring-inset",
            view.cursor,
          )}
          style={{ backgroundColor: ground ?? undefined }}
          onClick={onClick}
          {...view.handlers}
        >
          <div
            className="flex min-h-full w-max min-w-full"
            style={bounds ? roomAround(room, bounds, fit) : undefined}
          >
            <div className="relative m-auto shrink-0">
              {behind && bounds ? (
                <CupBackdrop
                  url={behind.url}
                  cup={behind.cup}
                  sheets={behind.sheets}
                  paper={ground ? null : (paper[active] ?? null)}
                  bounds={bounds}
                  cssPxPerMm={cssPxPerMm}
                />
              ) : null}
              <canvas
                ref={canvasRef}
                role="img"
                aria-label={`Bản thiết kế ${name}, ${count} phần tử`}
                className="relative block"
                style={
                  bounds
                    ? { width: bounds.width * cssPxPerMm, height: bounds.height * cssPxPerMm }
                    : undefined
                }
              />
              {bounds ? (
                <>
                  <InteractionOverlay
                    ref={overlayRef}
                    cssPxPerMm={cssPxPerMm}
                    bounds={bounds}
                    onActivate={focusStage}
                    grabView={view.grabView}
                  />
                  <TextEditOverlay cssPxPerMm={cssPxPerMm} bounds={bounds} onClose={focusStage} />
                </>
              ) : null}
            </div>
          </div>
        </div>
        <StartGuide onDismiss={focusStage} />
      </div>
      <div className="relative">
        <ViewNotes>
          <ViewNote
            text={refusal ?? drop.note?.text ?? null}
            problem={refusal !== null || (drop.note?.problem ?? false)}
          />
        </ViewNotes>
      </div>
      <StageHint keysId={keysId} />
      {note}
      <StageZoomBar
        zoom={zoom}
        onZoom={view.zoomTo}
        framed={stage.framed}
        whole={stage.whole}
        onWhole={stage.setWhole}
        hidden={stage.hidden}
      />
    </div>
  );
}
