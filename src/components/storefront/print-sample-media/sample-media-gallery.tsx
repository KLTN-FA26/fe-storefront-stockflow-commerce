"use client";

import { goodsGround, goodsLook } from "@/components/storefront/desk/goods";
import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { mediaLabel, type SampleMediaItem } from "@/lib/print-samples";

import { PhotoGallery } from "./photo-gallery";
import { SampleMediaView } from "./sample-media-view";

interface SampleMediaGalleryProps {
  roundId: string;
  /** What the photos show, e.g. the SKU's product name. */
  title: string;
  media: readonly SampleMediaItem[];
  /** The item open, or null when the gallery is closed. */
  index: number | null;
  onIndexChange: (index: number | null) => void;
  /** What an item is called, where its place in `media` does not say it. */
  labelOf?: ((index: number) => string) | undefined;
}

/** The photos and videos of one SKU of a round over the whole window, each under its own name (K12). */
export function SampleMediaGallery({
  roundId,
  title,
  media,
  index,
  onIndexChange,
  labelOf,
}: SampleMediaGalleryProps) {
  const items = media.map((item, place) => ({
    id: item.id,
    video: item.video,
    label: labelOf?.(place) ?? mediaLabel(item, place + 1, title),
  }));
  return (
    <PhotoGallery
      title={L.gallery.title(title)}
      tone={goodsGround(goodsLook(title), true)}
      items={items}
      index={index}
      onIndexChange={onIndexChange}
    >
      {(shown, sizes, glass) => {
        const item = media[shown];
        return item ? (
          <SampleMediaView
            roundId={roundId}
            media={item}
            label={items[shown]?.label}
            mode="full"
            sizes={sizes}
            glass={glass}
          />
        ) : null;
      }}
    </PhotoGallery>
  );
}
