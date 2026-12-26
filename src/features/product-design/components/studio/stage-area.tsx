"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/cn";

import { COLOR_DISCLAIMER } from "../color-disclaimer";
import { CanvasStage } from "./canvas-stage";
import { DRAWING_SHARE, drawingBasis } from "./drawing-share";
import { ImagePaste } from "./image-paste";
import { RectSizeNote } from "./rect-size-note";
import { StageDivider } from "./stage-divider";
import { StockNote } from "./stock-note";
import { SurfaceSwitcher } from "./surface-switcher";
import { UnprintedFaceNote } from "./unprinted-face-note";
import type { InHand } from "./use-live-product";
import { PREVIEW_HIDE_SELECTOR, PREVIEW_SHOW_SELECTOR, PreviewPill } from "./viewer-bar";
import { ViewerHost } from "./viewer-host";

const VIEW =
  "bg-bg-surface border-border-default flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[var(--r-lg)] border shadow-[var(--sh-sm)]";

/**
 * The 3D view's full screen ends before it is hidden: the full-screen element would leave a blank
 * screen, and the button that takes focus would sit behind it.
 */
function leaveFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
}

/**
 * The drawing and the 3D product side by side, so the customer sees each change on the product while
 * making it. The line between them moves; a draft's 3D view can be hidden for more room to draw.
 * Both stay mounted in every state, so that hiding one or the design changing status keeps them as
 * they are (the WebGL canvas, the drawing's zoom and selection, the focus in them): only classes
 * and widths change. Read-only: the product takes the larger part, and the print-area switcher
 * stands above the drawing (the editing bar that carries it otherwise is gone). A draft also hears
 * an image pasted on the stage while the image options are closed (`ImagePaste`). The line about
 * screen colours belongs to both views, so it stands once under the two.
 */
export function StageArea({
  productPhoto,
  InHand,
  readOnly,
}: {
  productPhoto?: ReactNode;
  InHand?: InHand | undefined;
  readOnly: boolean;
}) {
  const [moved, setMoved] = useState<number | null>(null);
  const [folded, setFolded] = useState(false);
  const alone = folded && !readOnly;
  const share = moved ?? (readOnly ? DRAWING_SHARE.view : DRAWING_SHARE.edit);
  const areaRef = useRef<HTMLDivElement>(null);
  const focusNext = useRef<string | null>(null);

  // Focus follows the button that was pressed to the one that undoes it, once that is on screen: the last one, as the
  // unfolded product lies over the 3D view and brings its own.
  useEffect(() => {
    const selector = focusNext.current;
    focusNext.current = null;
    if (!selector) return;
    [...(areaRef.current?.querySelectorAll<HTMLElement>(selector) ?? [])].at(-1)?.focus();
  }, [folded]);

  const hide = () => {
    leaveFullscreen();
    focusNext.current = PREVIEW_SHOW_SELECTOR;
    setFolded(true);
  };
  const show = () => {
    focusNext.current = PREVIEW_HIDE_SELECTOR;
    setFolded(false);
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
      <div ref={areaRef} className="relative flex min-h-0 flex-1">
        <section
          aria-label="Khung thiết kế"
          className={cn(VIEW, alone ? "flex-1" : "shrink-0")}
          style={alone ? undefined : drawingBasis(share)}
        >
          {readOnly ? (
            <div className="border-border-default flex h-11 shrink-0 items-center border-b px-2">
              <SurfaceSwitcher />
            </div>
          ) : null}
          <UnprintedFaceNote />
          <CanvasStage note={<RectSizeNote />} />
        </section>
        {alone ? null : (
          <StageDivider
            areaRef={areaRef}
            share={share}
            onShare={setMoved}
            onReset={() => setMoved(null)}
          />
        )}
        <ViewerHost
          productPhoto={productPhoto}
          InHand={InHand}
          onHide={readOnly ? undefined : hide}
          className={alone ? "hidden" : cn(VIEW, "flex-1")}
        />
        {alone ? <PreviewPill onShow={show} /> : null}
      </div>
      <p className="text-ink-tertiary flex shrink-0 flex-wrap justify-center gap-x-4 text-xs">
        {COLOR_DISCLAIMER}
        <StockNote className="text-ink-secondary" />
      </p>
      {readOnly ? null : <ImagePaste />}
    </div>
  );
}
