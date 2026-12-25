"use client";

import { ImageOff } from "lucide-react";
import Image from "next/image";
import { useState, type ReactNode } from "react";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { cn } from "@/lib/cn";
import { isRemoteImage } from "@/lib/remote-image";

/** What a picture is looked at through, laid round it. */
export type Glass = (picture: ReactNode) => ReactNode;

interface LinkedPictureProps {
  /** The short-lived link to the file, as the query that asks for it; `refetch` asks for a fresh one. */
  link: {
    isPending: boolean;
    isError: boolean;
    isFetching?: boolean;
    data?: string | undefined;
    refetch?: () => unknown;
  };
  alt: string;
  video?: boolean | undefined;
  /** A thumbnail shows a still frame; the gallery plays the video with its controls. */
  mode: "thumb" | "full";
  sizes: string;
  /** Not laid over a picture that could not be loaded: the way to ask for it again stands there. */
  glass?: Glass | undefined;
  className?: string | undefined;
}

/**
 * A photo or video behind a short-lived link. Where the link or the file behind it fails, that is said in its place,
 * never left to the browser's broken picture; one that is looked at can be asked for again.
 */
export function LinkedPicture({
  link,
  alt,
  video = false,
  mode,
  sizes,
  glass = (picture) => picture,
  className,
}: LinkedPictureProps) {
  const full = mode === "full";
  const src = link.data;
  // A link runs out while the page stays open: the one that brought nothing is kept, so a fresh one starts anew.
  const [broken, setBroken] = useState<string>();
  const failed = link.isError || !src || broken === src;

  if (link.isPending || (failed && link.isFetching)) {
    return glass(
      <span
        role="status"
        aria-label={L.gallery.loading}
        className={cn(
          "bg-bg-muted absolute inset-0 m-auto block animate-pulse motion-reduce:animate-none",
          // About where the thing will stand, not the whole window going grey.
          full && "h-3/5 w-2/5 max-w-[24rem] rounded-[var(--r-md)]",
          className,
        )}
      />,
    );
  }
  if (failed && full) {
    return (
      <div
        className={cn(
          "absolute inset-0 flex flex-col items-center justify-center gap-1 p-4 text-center",
          className,
        )}
      >
        <ImageOff aria-hidden="true" className="mb-2 size-8" strokeWidth={1.5} />
        <p className="text-support font-semibold">{L.gallery.failed(video)}</p>
        {link.refetch ? (
          <button
            type="button"
            className="text-support min-h-11 cursor-pointer px-3 underline underline-offset-4"
            onClick={() => {
              setBroken(undefined);
              void link.refetch?.();
            }}
          >
            {L.gallery.again}
          </button>
        ) : null}
      </div>
    );
  }
  if (failed) {
    return (
      <span
        role="img"
        aria-label={L.gallery.failed(video)}
        className={cn(
          "text-ink-secondary absolute inset-0 flex items-center justify-center",
          className,
        )}
      >
        {/* A video's thumbnail carries its play mark already. */}
        {video ? null : <ImageOff aria-hidden="true" className="size-5" />}
      </span>
    );
  }
  // Keyed by its link: the picture before never stands in for the one that is still loading.
  return glass(
    video ? (
      <video
        key={src}
        src={src}
        playsInline
        preload="metadata"
        aria-label={alt}
        onError={() => setBroken(src)}
        {...(full ? { controls: true } : { muted: true })}
        className={cn(
          "absolute inset-0 size-full",
          full ? "object-contain" : "object-cover",
          className,
        )}
      />
    ) : (
      <Image
        key={src}
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        unoptimized={isRemoteImage(src)}
        onError={() => setBroken(src)}
        className={cn(full ? "object-contain" : "object-cover", className)}
      />
    ),
  );
}
