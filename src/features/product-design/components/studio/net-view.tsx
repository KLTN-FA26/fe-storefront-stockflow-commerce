"use client";

import { Box, Expand } from "lucide-react";
import { useRef, type RefObject } from "react";

import { cn } from "@/lib/cn";

import { facePrinted, type Hex, type PrintAreaCode, type RectMm } from "../../engine";
import type { NetPlace } from "../../engine/surfaces/net";
import { BlankTemplateButton } from "./blank-template-button";
import { faceName } from "./face-name";
import { fitNet, NAME_PX } from "./fit-net";
import { useEditorState, useStudio } from "./studio-context";
import { StudioIconButton } from "./studio-icon-button";
import { useFullscreen } from "./use-fullscreen";
import { usePaperColours } from "./use-paper-colours";
import { useElementSize, useSurfacePaint } from "./use-surface-paint";
import { FOLD_ATTRIBUTE, ViewerHint, ViewerStrip, WordedControl } from "./viewer-bar";

const TURNS = ["", "rotate-90", "rotate-180", "-rotate-90"] as const;

/** One face as it prints, turned as it lies on the sheet, its name over it: a press opens it in the drawing. */
function NetFace({
  place: { code, x, y, quarters },
  bounds,
  scale,
  name,
  printed,
  active,
  paper,
  onOpen,
}: {
  place: NetPlace;
  bounds: RectMm;
  scale: number;
  name: string;
  printed: boolean;
  active: boolean;
  /** The stock's colour, where the product's file gives one. */
  paper: Hex | undefined;
  onOpen: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dpr = window.devicePixelRatio || 1;
  useSurfacePaint(canvasRef, code as PrintAreaCode, "preview", scale * dpr);
  const [across, down] = [bounds.width * scale, bounds.height * scale];
  const [width, height] = quarters % 2 === 0 ? [across, down] : [down, across];
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onOpen}
      className="focus-visible:ring-accent absolute flex flex-col items-center rounded-[var(--r-sm)] outline-none focus-visible:ring-2"
      style={{ left: x - width / 2, top: y - height / 2 - NAME_PX, width }}
    >
      <span
        className={cn(
          "flex items-center text-xs whitespace-nowrap",
          active ? "text-accent font-semibold" : "text-ink-secondary",
        )}
        style={{ height: NAME_PX }}
      >
        {name}
        {printed ? null : " (không in)"}
      </span>
      <span
        className={cn(
          "bg-bg-surface relative block w-full overflow-hidden outline",
          active ? "outline-accent outline-2" : "outline-border-strong",
          printed ? null : "opacity-60 outline-dashed",
        )}
        style={{ height, backgroundColor: paper }}
      >
        <canvas
          ref={canvasRef}
          aria-hidden
          className={cn(
            "absolute top-1/2 left-1/2 block max-w-none -translate-x-1/2 -translate-y-1/2",
            TURNS[quarters],
          )}
          style={{ width: across, height: down }}
        />
      </span>
    </button>
  );
}

/**
 * The product of several faces laid flat, as the sheet it is folded from ("Trải phẳng"): every face with what
 * prints on it, up to date with the drawing beside it. A press on a face opens it there. Its strip goes back to the
 * 3D product and gives the empty pages to draw on in another program.
 */
export function NetView({
  onFold,
  onHide,
  fullscreenTarget,
}: {
  onFold: () => void;
  onHide?: (() => void) | undefined;
  fullscreenTarget: RefObject<HTMLElement | null>;
}) {
  const { editor, surfaces, template } = useStudio();
  const { kind } = template.model;
  const active = useEditorState((s) => s.activeSurface);
  const layout = useEditorState((s) => s.document.print?.layout);
  const readOnly = useEditorState((s) => s.readOnly);
  const paper = usePaperColours();
  const roomRef = useRef<HTMLDivElement>(null);
  const room = useElementSize(roomRef);
  const [fullscreen, toggleFullscreen] = useFullscreen(fullscreenTarget);

  const faces = surfaces.order.flatMap((code) => {
    const bounds = surfaces.byCode[code]?.flatBounds;
    return bounds ? [{ code, bounds, width: bounds.width, height: bounds.height }] : [];
  });
  const fit = fitNet(kind, faces, room);

  return (
    <div className="bg-bg-surface absolute inset-0 flex flex-col">
      <div className="bg-bg-subtle flex min-h-0 flex-1 flex-col">
        <div
          ref={roomRef}
          role="group"
          aria-label="Các mặt trải phẳng"
          className="relative min-h-0 flex-1 overflow-hidden"
        >
          {fit?.places.map((place) => {
            const face = faces.find(({ code }) => code === place.code);
            return face ? (
              <NetFace
                key={face.code}
                place={place}
                bounds={face.bounds}
                scale={fit.scale}
                name={faceName(template.printAreas, surfaces.order, face.code)}
                printed={facePrinted(layout, face.code, kind)}
                active={face.code === active}
                paper={paper[face.code]}
                onOpen={() => editor.setActiveSurface(face.code)}
              />
            ) : null;
          })}
        </div>
        <ViewerHint>Bấm một mặt để {readOnly ? "xem" : "vẽ lên"} mặt đó</ViewerHint>
      </div>
      <ViewerStrip
        onHide={onHide}
        end={
          <StudioIconButton
            label="Toàn màn hình"
            aria-pressed={fullscreen}
            onClick={toggleFullscreen}
          >
            <Expand aria-hidden />
          </StudioIconButton>
        }
      >
        <WordedControl label="Xem 3D" icon={Box} onClick={onFold} {...FOLD_ATTRIBUTE} />
        <BlankTemplateButton />
      </ViewerStrip>
    </div>
  );
}
