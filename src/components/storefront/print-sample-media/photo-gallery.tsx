"use client";

import { X, ZoomIn, ZoomOut } from "lucide-react";
import { type KeyboardEvent, type ReactNode } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { onTone, type Tone } from "@/constants/tones";

import { LensPicture } from "./lens-picture";
import { SampleGalleryNav } from "./sample-gallery-nav";
import { useLens } from "./use-lens";

import type { Glass } from "./linked-picture";

/** One thing the gallery can stand on. */
export interface GalleryItem {
  id: string;
  /** What it is called over the picture and read out: "Ảnh 2 · Ly giấy 12oz". */
  label: string;
  /** It has controls of its own: no glass over it. */
  video?: boolean;
}

interface PhotoGalleryProps {
  /** Names the window for those who cannot see it. */
  title: string;
  /** The ground of the goods: photographs of them stand on it. */
  tone: Tone;
  items: readonly GalleryItem[];
  /** The item open, or null while the gallery is closed. */
  index: number | null;
  onIndexChange: (index: number | null) => void;
  /** The picture itself, filling what it stands in; `sizes` follows the glass it is laid under. */
  children: (index: number, sizes: string, glass: Glass | undefined) => ReactNode;
}

const iconButton =
  "hover:bg-bg-subtle inline-flex size-11 cursor-pointer items-center justify-center rounded-[var(--r-sm)] transition-colors disabled:cursor-default disabled:opacity-40";

/**
 * Photos and videos over the whole window, on the ground of the goods: previous and next (buttons and the arrow keys), a
 * glass to look closer, what is shown (K12) and its position. Esc closes it (the dialog's own).
 */
export function PhotoGallery({
  title,
  tone,
  items,
  index,
  onIndexChange,
  children,
}: PhotoGalleryProps) {
  const current = index === null ? undefined : items[index];
  const lens = useLens(current?.id ?? null);
  const go = (step: number) => {
    if (index === null || items.length < 2) return;
    onIndexChange((index + step + items.length) % items.length);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (lens.onArrow(event)) return;
    if (event.key === "ArrowLeft") go(-1);
    if (event.key === "ArrowRight") go(1);
  };
  const { style, ...words } = onTone(tone);

  return (
    <Dialog
      open={current !== undefined}
      onOpenChange={(open) => (open ? undefined : onIndexChange(null))}
    >
      <DialogContent
        {...words}
        // The page's dialogs are sheets with a margin (desk.css); this one is the whole window.
        style={{ ...style, padding: 0, gap: 0, borderRadius: 0 }}
        showCloseButton={false}
        onKeyDown={onKeyDown}
        className="bg-bg-surface text-ink-primary top-0 left-0 grid h-dvh w-screen max-w-none translate-x-0 translate-y-0 grid-rows-[auto_minmax(0,1fr)] sm:max-w-none"
      >
        <header className="flex items-center gap-1 py-2 pr-3 pl-5 sm:pr-6 sm:pl-8">
          <DialogTitle className="sr-only">{title}</DialogTitle>
          <DialogDescription className="min-w-0 flex-1 truncate font-medium">
            {current?.label}
            {index !== null && items.length > 1 ? (
              <span className="ml-3 tabular-nums">
                {L.gallery.position(index + 1, items.length)}
              </span>
            ) : null}
          </DialogDescription>
          {current && !current.video ? (
            <>
              <button
                type="button"
                className={iconButton}
                aria-label={L.gallery.zoomOut}
                disabled={lens.level === 0}
                onClick={lens.farther}
              >
                <ZoomOut aria-hidden="true" className="size-5" />
              </button>
              <button
                type="button"
                className={iconButton}
                aria-label={L.gallery.zoomIn}
                disabled={lens.nearest}
                onClick={lens.nearer}
              >
                <ZoomIn aria-hidden="true" className="size-5" />
              </button>
            </>
          ) : null}
          <button
            type="button"
            className={iconButton}
            aria-label={L.gallery.close}
            onClick={() => onIndexChange(null)}
          >
            <X aria-hidden="true" className="size-6" />
          </button>
        </header>
        <div className="relative min-h-0">
          {current && index !== null ? (
            <div {...lens.under}>
              {children(
                index,
                lens.level > 0 ? "200vw" : "100vw",
                current.video
                  ? undefined
                  : (picture) => (
                      <LensPicture label={current.label} lens={lens}>
                        {picture}
                      </LensPicture>
                    ),
              )}
            </div>
          ) : null}
          {items.length > 1 ? (
            <SampleGalleryNav onPrevious={() => go(-1)} onNext={() => go(1)} />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
