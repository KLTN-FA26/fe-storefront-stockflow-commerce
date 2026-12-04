"use client";

import Image from "next/image";
import { Palette } from "lucide-react";

import { cn } from "@/lib/cn";
import { isRemoteImage } from "@/lib/remote-image";

import type { Design } from "../types";
import { useVariantLeadImage } from "../variant-image";

type Props = {
  design: Pick<Design, "previewUrl" | "product">;
  /** The preview's alternative text; the product's image is described as such. */
  alt: string;
  sizes: string;
  /** A small frame (a row's thumbnail): a tighter padding, no words under the placeholder. */
  compact?: boolean;
};

/**
 * A design's picture in a frame that is `relative` and sized by its parent: its preview, else - before it is ever sent
 * for review, when it has none - the image of the variant it is drawn on, marked "Ảnh sản phẩm" so it is not taken for
 * the design; else a placeholder.
 */
export function DesignImage({ design, alt, sizes, compact = false }: Props) {
  const fallback = useVariantLeadImage(design.previewUrl ? null : design.product.slug);
  const src = design.previewUrl ?? fallback.data ?? null;
  const ofProduct = !design.previewUrl && !!src;
  if (!src) {
    return (
      <span className="text-ink-tertiary absolute inset-0 flex flex-col items-center justify-center gap-1 text-xs">
        <Palette className={compact ? "size-5" : "size-6"} aria-hidden="true" />
        {compact ? null : "Chưa có bản xem trước"}
      </span>
    );
  }
  return (
    <>
      <Image
        src={src}
        alt={ofProduct ? `Ảnh sản phẩm ${design.product.title}` : alt}
        fill
        unoptimized={isRemoteImage(src) || src.startsWith("blob:")}
        sizes={sizes}
        className={cn("object-contain", compact ? "p-1" : "p-4", ofProduct && "opacity-90")}
      />
      {ofProduct && !compact ? (
        <span className="bg-bg-surface/90 text-ink-secondary border-border-default absolute bottom-2 left-2 rounded-full border px-2 py-0.5 text-[0.6875rem] font-medium">
          Ảnh sản phẩm
        </span>
      ) : null}
    </>
  );
}
