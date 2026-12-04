"use client";

import { useState, type KeyboardEvent } from "react";
import { X, ZoomIn, ZoomOut } from "lucide-react";

import { PRINT_SAMPLE_CONFIG, PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { mediaLabel, type SampleMediaItem } from "@/lib/print-samples";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

import { SampleGalleryNav } from "./sample-gallery-nav";
import { SampleMediaView } from "./sample-media-view";

interface SampleMediaGalleryProps {
  roundId: string;
  /** What the photos show, e.g. the SKU's product name. */
  title: string;
  media: readonly SampleMediaItem[];
  /** The item open, or null when the gallery is closed. */
  index: number | null;
  onIndexChange: (index: number | null) => void;
}

const LEVELS = PRINT_SAMPLE_CONFIG.zoomLevels;
const ICON_BUTTON = "min-h-11 min-w-11 rounded-full";

/**
 * The full-screen gallery of a SKU's photos and videos: previous / next (buttons and the arrow keys), zoom on a photo
 * (the picture grows and the frame scrolls), what it shows ("Ảnh 2 · …", K12) and the position. Esc closes it (the dialog's own).
 */
export function SampleMediaGallery({
  roundId,
  title,
  media,
  index,
  onIndexChange,
}: SampleMediaGalleryProps) {
  const [zoom, setZoom] = useState(0);
  const current = index === null ? undefined : media[index];
  const go = (step: number) => {
    if (index === null || media.length < 2) return;
    setZoom(0);
    onIndexChange((index + step + media.length) % media.length);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowLeft") go(-1);
    if (event.key === "ArrowRight") go(1);
  };
  const scale = LEVELS[zoom] ?? 1;
  const zoomable = current !== undefined && !current.video;

  return (
    <Dialog
      open={current !== undefined}
      onOpenChange={(open) => {
        if (!open) {
          setZoom(0);
          onIndexChange(null);
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        onKeyDown={onKeyDown}
        className="bg-bg-base top-0 left-0 grid h-dvh w-screen max-w-none translate-x-0 translate-y-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-0 rounded-none p-0 sm:max-w-none"
      >
        <header className="border-border-default flex items-center gap-2 border-b px-4 py-2">
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-ink-primary truncate text-sm font-semibold">
              {L.gallery.title(title)}
            </DialogTitle>
            <DialogDescription className="text-ink-tertiary truncate text-xs">
              {current && index !== null ? mediaLabel(current, index + 1, title) : ""}{" "}
              <span className="tabular-nums">
                {index === null ? "" : L.gallery.position(index + 1, media.length)}
              </span>
            </DialogDescription>
          </div>
          {zoomable ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={ICON_BUTTON}
                aria-label={L.gallery.zoomOut}
                disabled={zoom === 0}
                onClick={() => setZoom((level) => Math.max(level - 1, 0))}
              >
                <ZoomOut aria-hidden />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={ICON_BUTTON}
                aria-label={L.gallery.zoomIn}
                disabled={zoom === LEVELS.length - 1}
                onClick={() => setZoom((level) => Math.min(level + 1, LEVELS.length - 1))}
              >
                <ZoomIn aria-hidden />
              </Button>
            </>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={ICON_BUTTON}
            aria-label={L.gallery.close}
            onClick={() => onIndexChange(null)}
          >
            <X aria-hidden />
          </Button>
        </header>
        <div className="bg-bg-subtle overflow-auto" data-testid="sample-gallery-frame">
          {current ? (
            <div
              className="relative flex min-h-full min-w-full items-center justify-center"
              style={{ width: `${scale * 100}%`, height: `${scale * 100}%` }}
            >
              <SampleMediaView
                key={current.id}
                roundId={roundId}
                media={current}
                label={index === null ? undefined : mediaLabel(current, index + 1, title)}
                mode="full"
                sizes={`${scale * 100}vw`}
              />
            </div>
          ) : null}
        </div>
        {media.length > 1 ? (
          <SampleGalleryNav onPrevious={() => go(-1)} onNext={() => go(1)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
