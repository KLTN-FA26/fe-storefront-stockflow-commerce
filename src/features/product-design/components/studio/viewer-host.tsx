"use client";

import { UnfoldHorizontal } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/cn";

import { isWebGLAvailable } from "../../engine";
import { COLOR_DISCLAIMER } from "../color-disclaimer";
import { FlatPreview } from "./flat-preview";
import { NetView } from "./net-view";
import { useStudio } from "./studio-context";
import type { InHand } from "./use-live-product";
import { Viewer3D } from "./viewer-3d";
import { FOLD_ATTRIBUTE, FOLD_SELECTOR, ViewerStrip, WordedControl } from "./viewer-bar";

/**
 * The live preview: the three.js model where WebGL works, else (no WebGL, the context lost for
 * good, a model that cannot be built) the flat preview with "Preview 3D không khả dụng".
 * `productPhoto` is the product's gallery photo, shown by the flat preview. A product of several
 * faces can be laid flat in the same place (`NetView`); the view under it stays mounted, unseen, so
 * the model is still there on the way back. The whole panel goes full screen, and there it carries
 * the colour disclaimer itself: the one under both views is out of sight then.
 */
export function ViewerHost({
  productPhoto,
  InHand,
  className,
  onHide,
}: {
  productPhoto?: ReactNode;
  InHand?: InHand | undefined;
  className?: string;
  /** Present while the customer may hide the preview. */
  onHide?: (() => void) | undefined;
}) {
  // Probed once: a browser does not gain or lose WebGL while the studio is open.
  const [available, setAvailable] = useState(isWebGLAvailable);
  const fallBack = useCallback(() => setAvailable(false), []);
  const panelRef = useRef<HTMLElement>(null);
  const severalFaces = useStudio().surfaces.order.length > 1;
  const [flat, setFlat] = useState(false);
  const shown = useRef(flat);

  // Focus follows from the button that was pressed to the one that undoes it, once that is on screen.
  useEffect(() => {
    if (shown.current === flat) return;
    shown.current = flat;
    [...(panelRef.current?.querySelectorAll<HTMLElement>(FOLD_SELECTOR) ?? [])].at(-1)?.focus();
  }, [flat]);
  const onUnfold = severalFaces ? () => setFlat(true) : undefined;

  return (
    <section ref={panelRef} aria-label="Xem trước sản phẩm" className={className}>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div className={cn("flex min-h-0 flex-1 flex-col", flat && "invisible")}>
          {available ? (
            <Viewer3D
              onUnavailable={fallBack}
              fullscreenTarget={panelRef}
              onUnfold={onUnfold}
              onHide={onHide}
              InHand={InHand}
            />
          ) : (
            <>
              <div className="min-h-0 flex-1">
                <FlatPreview productPhoto={productPhoto} />
              </div>
              {onHide || onUnfold ? (
                <ViewerStrip onHide={onHide}>
                  {onUnfold ? (
                    <WordedControl
                      label="Trải phẳng"
                      icon={UnfoldHorizontal}
                      onClick={onUnfold}
                      {...FOLD_ATTRIBUTE}
                    />
                  ) : null}
                </ViewerStrip>
              ) : null}
            </>
          )}
        </div>
        {flat ? (
          <NetView onFold={() => setFlat(false)} onHide={onHide} fullscreenTarget={panelRef} />
        ) : null}
      </div>
      <p className="text-ink-tertiary border-border-default hidden border-t px-3 py-2 text-xs [:fullscreen_&]:block">
        {COLOR_DISCLAIMER}
      </p>
    </section>
  );
}
