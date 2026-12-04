"use client";

import Image from "next/image";
import { ImageOff } from "lucide-react";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { cn } from "@/lib/cn";
import { useSampleMediaLink, type SampleMediaItem } from "@/lib/print-samples";
import { isRemoteImage } from "@/lib/remote-image";

import { Skeleton } from "@/components/ui/skeleton";

interface SampleMediaViewProps {
  roundId: string;
  media: SampleMediaItem;
  /** "Ảnh 2 · Ly giấy 12oz" (K12): what the picture is, for its alt text; the file name is not the customer's. */
  label?: string | undefined;
  /** A thumbnail shows a still frame; the gallery plays the video with its controls. */
  mode: "thumb" | "full";
  sizes: string;
  className?: string;
}

/**
 * One photo or video of a round, through its short-lived link (the BE never hands the files out otherwise). Asked for
 * only when shown; a link that fails says so in place rather than leaving a blank box.
 */
export function SampleMediaView({
  roundId,
  media,
  label,
  mode,
  sizes,
  className,
}: SampleMediaViewProps) {
  const link = useSampleMediaLink(roundId, media.id);
  const alt = label ?? (media.video ? L.gallery.video : L.status.unknown);

  if (link.isPending) {
    return (
      <Skeleton
        className={cn("size-full", className)}
        aria-label={L.gallery.loading}
        role="status"
      />
    );
  }
  if (link.isError) {
    return (
      <div
        role="img"
        aria-label={L.gallery.failed}
        className={cn("text-ink-tertiary flex size-full items-center justify-center", className)}
      >
        <ImageOff aria-hidden className="size-5" />
      </div>
    );
  }
  if (media.video) {
    return mode === "full" ? (
      <video
        src={link.data}
        controls
        playsInline
        preload="metadata"
        aria-label={alt}
        className={cn("max-h-full max-w-full", className)}
      />
    ) : (
      <video
        src={link.data}
        muted
        playsInline
        preload="metadata"
        aria-label={alt}
        className={cn("size-full object-cover", className)}
      />
    );
  }
  return (
    <Image
      src={link.data}
      alt={alt}
      fill
      sizes={sizes}
      unoptimized={isRemoteImage(link.data)}
      className={cn(mode === "full" ? "object-contain" : "object-cover", className)}
    />
  );
}
