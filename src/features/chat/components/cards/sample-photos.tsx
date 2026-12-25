"use client";

import { Play } from "lucide-react";
import { useState } from "react";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";

import { cn } from "@/lib/cn";
import { mediaLabel, useSampleMediaLink, type SampleMediaItem } from "@/lib/print-samples";

import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { SampleMediaGallery } from "@/components/storefront/print-sample-media/sample-media-gallery";
import { SampleMediaView } from "@/components/storefront/print-sample-media/sample-media-view";

import type { Good } from "../../goods";

const PHOTOGRAPH = "image/jpeg";

/**
 * A photo in its window. A JPEG is a photograph with its surroundings and fills it, a video too; a picture cut out of
 * its ground stands on the ground of its goods, as those do everywhere else.
 */
function Shot({
  roundId,
  said,
  media,
  label,
}: {
  roundId: string;
  said: Good["said"];
  media: SampleMediaItem;
  label: string;
}) {
  const cutOut = !media.video && media.contentType !== PHOTOGRAPH;
  const link = useSampleMediaLink(roundId, media.id, cutOut).data;
  const sizes = "(min-width: 40rem) 340px, 100vw";
  if (cutOut && link)
    return (
      <GoodsPicture
        said={said}
        src={link}
        alt={label}
        sizes={sizes}
        close={1.35}
        className="size-full"
      />
    );
  return (
    <SampleMediaView roundId={roundId} media={media} label={label} mode="thumb" sizes={sizes} />
  );
}

/**
 * The photographs of a sample, large enough to judge a print by; any of them opens the full-window gallery. Up to `most`
 * of them stand side by side, and what does not fit is counted on the last.
 */
export function SamplePhotos({
  roundId,
  title,
  said = [title],
  media,
  most = 1,
  className,
}: {
  roundId: string;
  title: string;
  /** All that is known of the goods, for the ground they stand on; else `title`. */
  said?: Good["said"];
  media: readonly SampleMediaItem[];
  most?: number;
  className?: string;
}) {
  const [open, setOpen] = useState<number | null>(null);
  if (media.length === 0) return null;
  const shown = media.slice(0, most);
  const hidden = media.length - shown.length;
  return (
    <>
      <ul aria-label={L.gallery.title(title)} className={cn("flex gap-1.5", className)}>
        {shown.map((item, index) => {
          const label = mediaLabel(item, index + 1, title);
          const more = hidden > 0 && index === shown.length - 1;
          return (
            <li key={item.id} className="min-w-0 flex-1">
              <button
                type="button"
                aria-label={
                  more ? `${L.gallery.open(label)}, còn ${hidden} ảnh` : L.gallery.open(label)
                }
                onClick={() => setOpen(index)}
                className="bg-bg-muted relative block size-full cursor-zoom-in overflow-hidden rounded-[var(--r-sm)]"
              >
                <Shot roundId={roundId} said={said} media={item} label={label} />
                {item.video ? (
                  <span className="text-stock-white absolute inset-0 grid place-items-center">
                    <span className="bg-stock-ink/60 grid size-14 place-items-center rounded-full">
                      <Play aria-hidden="true" className="size-6 fill-current" />
                    </span>
                  </span>
                ) : null}
                {more ? (
                  <span className="bg-stock-white text-stock-ink text-note absolute right-2 bottom-2 rounded-[var(--r-sm)] px-2 py-0.5 font-semibold tabular-nums">
                    {L.gallery.more(hidden)} ảnh
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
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
