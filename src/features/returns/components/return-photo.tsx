"use client";

import { ImageIcon } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import {
  EVIDENCE_GROUND,
  EVIDENCE_TILE_SIZES,
  evidenceTile,
} from "@/components/storefront/evidence-uploader-item";
import {
  LinkedPicture,
  type Glass,
} from "@/components/storefront/print-sample-media/linked-picture";
import { onTone } from "@/constants/tones";
import { retryTransient } from "@/lib/api/retry";
import { cn } from "@/lib/cn";
import { getReturnPhotoLink, returnKeys, type CustomerReturnEvidence } from "@/lib/returns";

/** The BE's links live for five minutes; one is asked for again well before that. */
const LINK_FRESH_MS = 60_000;

/** A photo of the claim as it was sent; a click opens it over the whole window. */
export function ReturnPhotoTile({
  photo,
  label,
  onOpen,
}: {
  photo: CustomerReturnEvidence;
  label: string;
  onOpen: () => void;
}) {
  // A thumbnail whose file does not load falls back to its name, never to the browser's broken picture.
  const [broken, setBroken] = useState(false);
  return (
    <li className="min-w-0">
      <button
        type="button"
        aria-label={`Xem ${label.toLowerCase()}`}
        onClick={onOpen}
        className="group block w-full cursor-pointer rounded-[var(--r-sm)]"
      >
        <span
          {...onTone(EVIDENCE_GROUND)}
          className={cn(evidenceTile, "bg-bg-surface text-ink-primary")}
        >
          {photo.thumbnailUrl && !broken ? (
            <Image
              src={photo.thumbnailUrl}
              alt=""
              fill
              unoptimized
              sizes={EVIDENCE_TILE_SIZES}
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transform-none"
              onError={() => setBroken(true)}
            />
          ) : (
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4">
              <ImageIcon aria-hidden="true" className="size-8" strokeWidth={1.5} />
              <span className="text-note max-w-full truncate">{photo.originalName ?? label}</span>
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

/** The photo itself, over the whole window: behind a short-lived link, asked for only when it is looked at. */
export function ReturnPhotoFull({
  returnId,
  photoId,
  label,
  ...view
}: {
  returnId: string;
  photoId: string;
  label: string;
  sizes: string;
  glass: Glass | undefined;
}) {
  const link = useQuery({
    queryKey: [...returnKeys.detail(returnId), "photo", photoId],
    queryFn: () => getReturnPhotoLink(returnId, photoId),
    retry: retryTransient,
    staleTime: LINK_FRESH_MS,
    refetchOnWindowFocus: false,
  });
  return <LinkedPicture {...view} link={link} alt={label} mode="full" />;
}
