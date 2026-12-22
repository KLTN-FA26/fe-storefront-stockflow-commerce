"use client";

import Image from "next/image";
import { useState } from "react";

import { isPlaceholderImage, productShapeOf } from "@/lib/product-image";
import { isRemoteImage } from "@/lib/remote-image";

import { Skeleton } from "@/components/shared";
import { Button } from "@/components/ui/button";

import { ProductIllustration } from "./product-illustration";

interface GalleryImage {
  src: string;
  alt: string;
}

interface ImageGalleryProps {
  images: GalleryImage[];
  /** The product's name: without a real image, the drawing of its kind (sf-01). */
  productName?: string | undefined;
  /**
   * The images are still being asked for. Until they answer, an empty list means "not known yet", not "none":
   * drawing the product's kind then would flash a picture that is not this product before its own photos.
   */
  loading?: boolean;
}

export function ImageGallery({
  images: given,
  productName = "",
  loading = false,
}: ImageGalleryProps) {
  const [active, setActive] = useState(0);
  // A placeholder service's grey box with the SKU on it is no image to a customer (sf-01).
  const images = given.filter((image) => !isPlaceholderImage(image.src));
  const selected = images[active] ?? images[0];

  if (loading && !selected) {
    return (
      <Skeleton
        role="status"
        aria-label="Đang tải ảnh sản phẩm"
        className="aspect-square w-full rounded-[var(--r-lg)] lg:aspect-[5/4]"
      />
    );
  }

  if (!selected) {
    return (
      <ProductIllustration
        shape={productShapeOf(productName)}
        className="border-border-default bg-bg-subtle aspect-square rounded-[var(--r-lg)] border"
      />
    );
  }

  return (
    // Thumbnails run down the left of the picture on a wide screen, under it on a phone.
    <div className="flex flex-col gap-3 lg:flex-row-reverse">
      <div className="border-border-default bg-bg-subtle relative aspect-square min-w-0 flex-1 overflow-hidden rounded-[var(--r-lg)] border lg:aspect-[5/4]">
        <Image
          src={selected.src}
          alt={selected.alt}
          fill
          unoptimized={isRemoteImage(selected.src)}
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-contain"
        />
      </div>
      <div className="-m-1 flex shrink-0 gap-2 overflow-x-auto p-1 lg:max-h-[min(36rem,70dvh)] lg:flex-col lg:overflow-x-visible lg:overflow-y-auto">
        {images.map((image, index) => (
          <Button
            key={`${index}-${image.src}`}
            type="button"
            variant="ghost"
            aria-label={`Xem ảnh ${index + 1}`}
            aria-pressed={active === index}
            className={`bg-bg-surface relative size-20 shrink-0 overflow-hidden rounded-[var(--r-md)] border p-0 lg:size-24 ${active === index ? "border-accent ring-accent ring-1" : "border-border-default"}`}
            onClick={() => setActive(index)}
          >
            <Image
              src={image.src}
              alt={image.alt}
              fill
              unoptimized={isRemoteImage(image.src)}
              sizes="96px"
              className="object-contain p-1"
            />
          </Button>
        ))}
      </div>
    </div>
  );
}
