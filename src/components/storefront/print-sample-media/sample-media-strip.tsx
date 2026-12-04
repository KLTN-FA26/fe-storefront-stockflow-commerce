"use client";

import { useState } from "react";
import { PlayCircle } from "lucide-react";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { cn } from "@/lib/cn";
import { mediaLabel, type SampleMediaItem } from "@/lib/print-samples";

import { Button } from "@/components/ui/button";

import { SampleMediaGallery } from "./sample-media-gallery";
import { SampleMediaView } from "./sample-media-view";

interface SampleMediaStripProps {
  roundId: string;
  /** What the photos show (the SKU's name), for the gallery's title and each tile's label. */
  title: string;
  media: readonly SampleMediaItem[];
  /** Tiles shown before a "+N" tile that opens the rest in the gallery (the chat card). */
  max?: number | undefined;
  size?: "sm" | "md";
}

const TILE = { sm: "size-14", md: "size-24 sm:size-28" } as const;

/**
 * A SKU's photos and videos as thumbnails; a video carries a play mark. A tile opens the full-screen gallery at that
 * item, where a video plays with its controls and a photo zooms.
 */
export function SampleMediaStrip({
  roundId,
  title,
  media,
  max,
  size = "md",
}: SampleMediaStripProps) {
  const [open, setOpen] = useState<number | null>(null);
  if (media.length === 0) return null;
  const shown = max !== undefined && media.length > max ? media.slice(0, max - 1) : media;
  const hidden = media.length - shown.length;

  return (
    <>
      <ul className="flex flex-wrap gap-2" aria-label={L.gallery.title(title)}>
        {shown.map((item, index) => (
          <li key={item.id}>
            <Button
              type="button"
              variant="ghost"
              aria-label={L.gallery.open(mediaLabel(item, index + 1, title))}
              onClick={() => setOpen(index)}
              className={cn(
                "border-border-default bg-bg-subtle relative overflow-hidden rounded-[var(--r-md)] border p-0",
                TILE[size],
              )}
            >
              <SampleMediaView
                roundId={roundId}
                media={item}
                label={mediaLabel(item, index + 1, title)}
                mode="thumb"
                sizes="112px"
              />
              {item.video ? (
                <PlayCircle
                  aria-hidden
                  className="text-ink-inverse absolute inset-0 m-auto size-7 drop-shadow"
                />
              ) : null}
            </Button>
          </li>
        ))}
        {hidden > 0 ? (
          <li>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(shown.length)}
              className={cn("rounded-[var(--r-md)] p-0 text-sm font-semibold", TILE[size])}
            >
              {L.gallery.more(hidden)}
            </Button>
          </li>
        ) : null}
      </ul>
      <SampleMediaGallery
        roundId={roundId}
        title={title}
        media={media}
        index={open}
        onIndexChange={setOpen}
      />
    </>
  );
}
