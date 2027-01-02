"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";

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

const turn =
  "bg-stock-white text-stock-ink hover:bg-stock-paper absolute top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full shadow-[var(--sh-md)] transition-colors";

/** A product as large as the page gives it room; with several photographs, a row of them under it to turn to. */
export function ImageGallery({
  images,
  said,
  size = null,
  loading = false,
  className,
}: ImageGalleryProps) {
  const [active, setActive] = useState(0);
  const row = useRef<HTMLUListElement>(null);
  const photos = images.flatMap(({ src, alt }) => {
    const photo = goodsPhoto(src);
    return photo ? [{ src: photo, alt }] : [];
  });
  const at = active < photos.length ? active : 0;
  const shown = photos[at];
  const several = photos.length > 1;
  const turnBy = (step: number) => {
    const next = (at + step + photos.length) % photos.length;
    setActive(next);
    // Its small picture comes into the row's sight; the page itself stays where it is.
    const small = row.current?.children[next];
    if (row.current && small instanceof HTMLElement)
      row.current.scrollLeft = small.offsetLeft - row.current.clientWidth / 2 + 32;
  };

  // The thing alone stands on the ground of its kind, as everywhere; a photograph with its own ground is a white card.
  const alone = shown !== undefined && isCutOut(shown.src);
  const { style, ...tone } = onTone(alone ? goodsLook(...said).tone : "white");
  if (shown)
    return (
      <div className={cn("flex flex-col gap-3", className)}>
        <div
          {...tone}
          style={style}
          className={cn(
            "relative min-h-0 flex-1 overflow-hidden rounded-[var(--r-lg)]",
            alone ? "bg-bg-surface" : "bg-stock-white border-border-default border",
          )}
        >
          <Image
            src={shown.src}
            alt={shown.alt}
            fill
            unoptimized={isRemoteImage(shown.src)}
            sizes="(min-width: 64rem) 50vw, 100vw"
            loading="eager"
            className="object-contain p-6"
          />
          {several ? (
            <>
              <button
                type="button"
                aria-label="Ảnh trước"
                onClick={() => turnBy(-1)}
                className={cn(turn, "left-3")}
              >
                <ChevronLeft aria-hidden="true" className="size-5" />
              </button>
              <button
                type="button"
                aria-label="Ảnh sau"
                onClick={() => turnBy(1)}
                className={cn(turn, "right-3")}
              >
                <ChevronRight aria-hidden="true" className="size-5" />
              </button>
              <p
                aria-live="polite"
                className="bg-stock-white text-stock-ink text-note absolute top-3 right-3 rounded-full px-3 py-1 font-medium tabular-nums"
              >
                <span className="sr-only">Ảnh </span>
                {at + 1}/{photos.length}
              </p>
            </>
          ) : null}
        </div>
        {several ? (
          // One row however many there are: the picture keeps its height.
          <ul
            ref={row}
            aria-label="Ảnh sản phẩm"
            className="relative flex shrink-0 [scrollbar-width:none] gap-3 overflow-x-auto"
          >
            {photos.map((photo, index) => (
              <li key={`${index}-${photo.src}`} className="shrink-0">
                <button
                  type="button"
                  aria-label={`Xem ảnh ${index + 1}`}
                  aria-pressed={index === at}
                  className="bg-bg-muted border-border-default aria-pressed:border-ink-primary relative block size-16 cursor-pointer overflow-hidden rounded-[var(--r-sm)] border focus-visible:-outline-offset-2 aria-pressed:border-2"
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
    );
  return (
    <div className={cn("relative overflow-hidden rounded-[var(--r-lg)]", className)}>
      {loading ? (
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
