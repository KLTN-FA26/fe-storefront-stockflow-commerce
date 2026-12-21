"use client";

import { Maximize, PanelsLeftRight, Scan, ZoomIn, ZoomOut } from "lucide-react";

import { Button } from "@/components/ui/button";

import { MAX_ZOOM, MIN_ZOOM } from "../../engine";
import { StudioIconButton } from "./studio-icon-button";

const ZOOM_STEP = 1.25;

const LABELS = {
  whole: "Xem cả vòng ly",
  frame: "Chỉ ô in",
  hidden: (count: number) => `${count} phần tử nằm ngoài ô in`,
} as const;

/**
 * The bar under the stage: − / zoom / + / "Vừa khung", and for a print choice with a frame view (a cup on one side)
 * "Xem cả vòng ly" ↔ "Chỉ ô in", with how many elements lie outside the frame, unseen there.
 */
export function StageZoomBar({
  zoom,
  onZoom,
  framed,
  whole,
  onWhole,
  hidden,
}: {
  zoom: number;
  onZoom: (zoom: number) => void;
  framed: boolean;
  whole: boolean;
  onWhole: (whole: boolean) => void;
  hidden: number;
}) {
  return (
    <div className="border-border-default flex flex-wrap items-center gap-1 border-t px-2 py-1">
      <StudioIconButton
        label="Thu nhỏ"
        onClick={() => onZoom(zoom / ZOOM_STEP)}
        disabled={zoom <= MIN_ZOOM}
      >
        <ZoomOut aria-hidden />
      </StudioIconButton>
      <output
        aria-label="Mức phóng"
        className="text-ink-secondary w-14 text-center text-sm tabular-nums"
      >
        {Math.round(zoom * 100)}%
      </output>
      <StudioIconButton
        label="Phóng to"
        onClick={() => onZoom(zoom * ZOOM_STEP)}
        disabled={zoom >= MAX_ZOOM}
      >
        <ZoomIn aria-hidden />
      </StudioIconButton>
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 rounded-[var(--r-md)] px-3"
        onClick={() => onZoom(1)}
        disabled={zoom === 1}
      >
        <Maximize aria-hidden className="mr-1.5 size-4" />
        Vừa khung
      </Button>
      {framed ? (
        <>
          <Button
            type="button"
            variant="ghost"
            aria-pressed={whole}
            className="min-h-11 rounded-[var(--r-md)] px-3"
            onClick={() => onWhole(!whole)}
          >
            {whole ? (
              <Scan aria-hidden className="mr-1.5 size-4" />
            ) : (
              <PanelsLeftRight aria-hidden className="mr-1.5 size-4" />
            )}
            {whole ? LABELS.frame : LABELS.whole}
          </Button>
          {!whole && hidden > 0 ? (
            <span role="status" className="text-warning-ink text-sm">
              {LABELS.hidden(hidden)}
            </span>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
