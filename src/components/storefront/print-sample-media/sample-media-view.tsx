"use client";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { useSampleMediaLink, type SampleMediaItem } from "@/lib/print-samples";

import { LinkedPicture, type Glass } from "./linked-picture";

interface SampleMediaViewProps {
  roundId: string;
  media: SampleMediaItem;
  /** "Ảnh 2 · Ly giấy 12oz" (K12): what the picture is, for its alt text; the file name is not the customer's. */
  label?: string | undefined;
  mode: "thumb" | "full";
  sizes: string;
  /** What it is looked at through. */
  glass?: Glass | undefined;
  className?: string;
}

/**
 * One photo or video of a round, through its short-lived link (the BE never hands the files out otherwise): asked for
 * only when shown. It fills what it stands in.
 */
export function SampleMediaView({ roundId, media, label, ...view }: SampleMediaViewProps) {
  return (
    <LinkedPicture
      {...view}
      link={useSampleMediaLink(roundId, media.id)}
      alt={label ?? (media.video ? L.gallery.video : L.status.unknown)}
      video={media.video}
    />
  );
}
