"use client";

import Image from "next/image";
import { useState } from "react";

import { onTone } from "@/constants/tones";
import { goodsPhoto, isCutOut } from "@/lib/catalog/goods-photo";
import { goodsShare } from "@/lib/catalog/goods-words";
import { cn } from "@/lib/cn";
import { isRemoteImage } from "@/lib/remote-image";

import { goodsKind, goodsLook } from "./desk/goods";
import { GoodsPicture } from "./desk/goods-picture";

interface ImageGalleryProps {
  images: readonly { src: string; alt: string }[];
  /** What the product is called: without a photograph of its own, our picture of the bare product of its kind. */
  said: readonly (string | null | undefined)[];
  size?: string | null | undefined;
  /**
   * The images are still being asked for. Until they answer, an empty list means "not known yet", not "none": another
   * product's picture must not flash before its own photographs.
   */
  loading?: boolean;
  /** Its height, or its place in the page. */
  className?: string;
}

/** A product as large as the page gives it room, and its other photographs to turn to. */
export function ImageGallery({
  images,
  said,
  size = null,
  loading = false,
  className,
}: ImageGalleryProps) {
  const [active, setActive] = useState(0);
  const photos = images.flatMap(({ src, alt }) => {
    const photo = goodsPhoto(src);
    return photo ? [{ src: photo, alt }] : [];
  });
  const shown = photos[active] ?? photos[0];

  // The thing alone stands on the ground of its kind, as everywhere; a photograph with its own ground is a white card.
  const alone = shown !== undefined && isCutOut(shown.src);
  const { style, ...tone } = onTone(alone ? goodsLook(...said).tone : "white");
  return (
    <div className={cn("relative overflow-hidden", className)}>
      {shown ? (
        <div {...tone} style={style} className="bg-bg-surface relative h-full">
          <Image
            src={shown.src}
            alt={shown.alt}
            fill
            unoptimized={isRemoteImage(shown.src)}
            sizes="(min-width: 64rem) 50vw, 100vw"
            loading="eager"
            className="object-contain p-6"
          />
          {photos.length > 1 ? (
            <ul
              aria-label="Ảnh sản phẩm"
              className="absolute inset-x-5 bottom-5 flex flex-wrap gap-3"
            >
              {photos.map((photo, index) => (
                <li key={`${index}-${photo.src}`}>
                  <button
                    type="button"
                    aria-label={`Xem ảnh ${index + 1}`}
                    aria-pressed={photo === shown}
                    className="bg-bg-surface border-border-default aria-pressed:border-ink-primary relative block size-16 cursor-pointer overflow-hidden rounded-[var(--r-sm)] border aria-pressed:border-2"
                    onClick={() => setActive(index)}
                  >
                    <Image
                      src={photo.src}
                      alt=""
                      fill
                      unoptimized={isRemoteImage(photo.src)}
                      sizes="4rem"
                      className="object-contain p-1"
                    />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : loading ? (
        <div
          role="status"
          aria-label="Đang tải ảnh sản phẩm"
          className="bg-ink-primary/10 h-full animate-pulse motion-reduce:animate-none"
        />
      ) : (
        <>
          <GoodsPicture
            said={said}
            sizes="(min-width: 64rem) 50vw, 100vw"
            tall={goodsShare(size, 0.7, 0.86)}
            eager
            className="h-full"
          />
          {/* A lid or a box has no picture here but the carton it comes in: it must not pass for the thing itself. */}
          {goodsKind(...said) === "carton" ? (
            <p className="text-note text-ink-primary absolute bottom-3 left-5">
              Chưa có ảnh sản phẩm này
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
