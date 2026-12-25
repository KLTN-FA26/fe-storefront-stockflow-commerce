import {
  LinkedPicture,
  type Glass,
} from "@/components/storefront/print-sample-media/linked-picture";
import { SampleMediaView } from "@/components/storefront/print-sample-media/sample-media-view";

import type { SampleMediaItem } from "@/lib/print-samples";

/** What can be laid out to look at: a photo or video of a round, or the drawing of the design it was printed from. */
export type Shown = { id: string; label: string } & (
  { roundId: string; media: SampleMediaItem; src?: undefined } | { src: string; media?: undefined }
);

export const isVideo = (shown: Shown): boolean => shown.media?.video === true;

/** One of them, whole on the stage (`full`) or as a tile (`thumb`). It fills what it stands in. */
export function SamplePicture({
  shown,
  ...view
}: {
  shown: Shown;
  mode: "thumb" | "full";
  sizes: string;
  glass?: Glass | undefined;
  className?: string;
}) {
  if (shown.media)
    return (
      <SampleMediaView {...view} roundId={shown.roundId} media={shown.media} label={shown.label} />
    );
  // The drawing of a design has a link that lasts.
  return (
    <LinkedPicture
      {...view}
      link={{ isPending: false, isError: false, data: shown.src }}
      alt={shown.label}
    />
  );
}
