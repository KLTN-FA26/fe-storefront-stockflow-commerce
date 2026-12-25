"use client";

import Image from "next/image";

import { goodsGround, goodsLook } from "@/components/storefront/desk/goods";
import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";
import { useSampleMediaLink, type SampleMediaItem } from "@/lib/print-samples";
import { isRemoteImage } from "@/lib/remote-image";

interface SampleWindowProps {
  roundId: string;
  /** What the goods are called, and their code: the ground they stand on. */
  said: readonly (string | null | undefined)[];
  media: SampleMediaItem | undefined;
  sizes: string;
  className?: string;
}

/**
 * A photo of a sample in a window of its own. A JPEG is a photograph with its surroundings and fills the window; a
 * picture cut out of its ground stands on the ground of its goods, as those do everywhere else.
 */
export function SampleWindow({ roundId, said, media, sizes, className }: SampleWindowProps) {
  const { data: link, isLoading } = useSampleMediaLink(
    roundId,
    media?.id ?? "",
    media !== undefined,
  );
  if (!link || media?.contentType !== "image/jpeg") {
    return (
      <GoodsPicture
        said={said}
        src={link}
        pending={isLoading}
        eager
        sizes={sizes}
        className={className ?? ""}
      />
    );
  }
  return (
    <span
      {...onTone(goodsGround(goodsLook(...said), true))}
      className={cn("bg-bg-surface relative block overflow-hidden", className)}
    >
      <Image
        src={link}
        alt=""
        fill
        sizes={sizes}
        unoptimized={isRemoteImage(link)}
        className="object-cover"
      />
    </span>
  );
}
