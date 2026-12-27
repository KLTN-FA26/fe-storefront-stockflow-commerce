"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";

import {
  elementOutline,
  groupIdOf,
  type PrintAreaCode,
  type PrintSurface,
  type ProductViewer,
} from "../../engine";
import { gapClip, windowPath } from "../../engine/surfaces/print-frames";
import { IDLE_MS } from "./paint-schedule";
import { selectionAt, useSelection } from "./selection";
import { selectionFrame, snapGuide } from "./selection-frame";
import type { SnapGuides } from "./stage-gesture";
import { useEditorState, useStudio, type StudioServices } from "./studio-context";
import { choiceFrames } from "./studio-paint";
import { hasMarks, paintMarks, type MarkColours, type SurfaceMarks } from "./viewer-marks";

const NOTHING: SurfaceMarks = {
  frames: [],
  landing: false,
  outlines: [],
  guides: [],
  target: null,
};

/** The most of the screen's px per CSS px worth drawing for: the product itself is drawn no finer. */
const MAX_DPR = 2;

/** Whether `value` changed a moment ago: it does so from frame to frame while something is dragged. */
function useMoving(value: unknown): boolean {
  const [still, setStill] = useState(value);
  useEffect(() => {
    const wait = setTimeout(() => setStill(value), IDLE_MS);
    return () => clearTimeout(wait);
  }, [value]);
  return still !== value;
}

/** The theme's colours where `element` stands; a canvas cannot read CSS custom properties. */
function coloursOf(element: Element): MarkColours {
  const style = getComputedStyle(element);
  const read = (token: string) => style.getPropertyValue(token).trim();
  return { line: read("--accent"), halo: read("--bg-surface"), guide: read("--info") };
}

/**
 * The closed paths of what the print choice prints on `surface`: its frames, else the print area, less the gap a print
 * all round leaves.
 */
function openFrames(services: Parameters<typeof choiceFrames>[0], surface: PrintSurface) {
  const frames = choiceFrames(services, surface);
  return frames?.framed
    ? frames.windows.map((window) => windowPath(surface, window))
    : [(frames && gapClip(surface, frames)) ?? surface.outline()];
}

/**
 * Draws on the 3D product what the drawing's overlay draws on the sheet: the outline of what is selected, the lines
 * a dragged element snaps to, and where the next new element goes. The part that can be printed is shown there too,
 * and on `face`, filled while an image held over it would land there (`landing`).
 */
export function useViewerMarks({
  viewer,
  canvasRef,
  face,
  landing,
  guides,
}: {
  viewer: ProductViewer | null;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  face: PrintAreaCode | null;
  landing: boolean;
  guides: SnapGuides;
}) {
  const services: StudioServices = useStudio();
  const { surfaces, sizer } = services;
  const selection = useSelection();
  const document = useEditorState((s) => s.document);
  const active = useEditorState((s) => s.activeSurface);
  const target = useEditorState((s) => s.target);
  const pxPerMm = useSyncExternalStore(
    useCallback((changed) => viewer?.on("scale", changed) ?? (() => undefined), [viewer]),
    () => viewer?.scale ?? 0,
    () => 0,
  );
  const moving = useMoving(document);
  const sheets = useRef(new Map<PrintAreaCode, HTMLCanvasElement>());
  const shown = useRef(new Set<PrintAreaCode>());

  // Another viewer shows nothing yet.
  useEffect(() => {
    const marked = shown.current;
    return () => marked.clear();
  }, [viewer]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!viewer || !canvas) return;

    const marksOf = (code: PrintAreaCode, surface: PrintSurface): SurfaceMarks => {
      const aimed = code === active && target !== null;
      const marks: SurfaceMarks = {
        ...NOTHING,
        frames: face === code || aimed ? openFrames(services, surface) : [],
        landing: landing && face === code,
      };
      if (code !== active) return marks;
      const element = selection?.element;
      const group =
        element && groupIdOf(element) !== undefined
          ? selectionAt({ surfaces, sizer }, { document, activeSurface: code }, element.id, true)
              ?.element
          : undefined;
      const lines = [guides.u, guides.v];
      return {
        ...marks,
        outlines: [
          ...(group
            ? [{ points: elementOutline(group, surface, sizer(group)), dashed: true }]
            : []),
          ...(element
            ? [
                {
                  points: selectionFrame(element, surface, sizer(element)).outline,
                  dashed: element.hidden,
                },
              ]
            : []),
        ],
        guides: (["u", "v"] as const).flatMap((axis, i) => {
          const at = lines[i];
          return at === null || at === undefined ? [] : [snapGuide(surface, axis, at)];
        }),
        target: target && surface.toFlat(target.u, target.v),
      };
    };

    for (const code of surfaces.order) {
      const surface = surfaces.byCode[code];
      if (!surface) continue;
      const marks = marksOf(code, surface);
      if (!hasMarks(marks)) {
        if (shown.current.delete(code)) viewer.setMarks(code, null);
        continue;
      }
      const sheet = sheets.current.get(code) ?? globalThis.document.createElement("canvas");
      sheets.current.set(code, sheet);
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      paintMarks(sheet, surface, marks, { pxPerMm, dpr, moving }, coloursOf(canvas));
      viewer.setMarks(code, sheet);
      shown.current.add(code);
    }
  }, [
    viewer,
    canvasRef,
    services,
    surfaces,
    sizer,
    selection,
    document,
    active,
    target,
    face,
    landing,
    guides,
    pxPerMm,
    moving,
  ]);
}
