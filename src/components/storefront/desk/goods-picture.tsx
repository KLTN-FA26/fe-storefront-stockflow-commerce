"use client";

import Image from "next/image";

import { onTone } from "@/constants/tones";
import { isCutOut } from "@/lib/catalog/goods-photo";
import { cn } from "@/lib/cn";
import { isRemoteImage } from "@/lib/remote-image";

import { goodsGround, goodsLook } from "./goods";
import { useGoodsPhotos } from "./goods-photos";
import css from "./goods.module.css";

import type { CSSProperties, Ref } from "react";

interface GoodsPictureProps {
  ref?: Ref<HTMLSpanElement>;
  /** What the goods are called: the design, the product, the variant, the SKU code; whatever is known. */
  said: readonly (string | null | undefined)[];
  /** The picture of the customer's own design (a transparent drawing of the product), when there is one. */
  src?: string | null | undefined;
  /** Only where no words beside it name the goods. */
  alt?: string;
  sizes: string;
  /** The thing's height in shares of the field. */
  tall?: number;
  /** How far over the field's lower edge it stands; negative: the edge cuts it. */
  rise?: number;
  /** A drawing with much air around it, seen from nearer: its side in shares of the field, only the air is cut. */
  close?: number | undefined;
  eager?: boolean;
  /** Their picture is still being asked for: the ground alone (its colour once a name is known), no guess that changes. */
  pending?: boolean;
  className?: string;
}

/**
 * The goods of an order, standing on the ground of their kind: the face an order has everywhere, in a list, on its own
 * page and in the chat. The customer's design when it has been drawn, else the product's photograph in the catalogue
 * (`GoodsPhotosProvider`), else the bare thing of its kind.
 */
export function GoodsPicture({
  ref,
  said,
  src,
  alt = "",
  sizes,
  tall = 0.78,
  rise = 0.1,
  close,
  eager = false,
  pending: asked = false,
  className,
}: GoodsPictureProps) {
  const photos = useGoodsPhotos();
  const pending = asked || (!src && photos.pending);
  const photo = src ? undefined : photos.photoOf(said);
  if (pending && !said.some(Boolean))
    return (
      <span ref={ref} aria-hidden="true" className={cn("bg-bg-subtle", css.field, className)} />
    );
  const look = goodsLook(...said);
  // While it is asked for, the ground is that of a print: hardly any order is without one, and it does not change then.
  const { style, ...tone } = onTone(
    photo && !isCutOut(photo) ? "white" : goodsGround(look, pending || Boolean(src)),
  );
  return (
    <span
      ref={ref}
      {...tone}
      style={
        {
          ...style,
          "--tall": tall,
          "--rise": rise,
          "--top": look.top,
          "--foot": look.foot,
          "--ratio": look.ratio,
          "--wide": look.wide,
          ...(close ? { "--close": close } : {}),
        } as CSSProperties
      }
      className={cn("bg-bg-surface", css.field, className)}
    >
      {pending ? null : src ? (
        <Image
          src={src}
          alt={alt}
          width={800}
          height={800}
          sizes={sizes}
          unoptimized={isRemoteImage(src) || src.startsWith("blob:")}
          loading={eager ? "eager" : "lazy"}
          className={cn(css.design, look.slender && css.slender, css.lift)}
        />
      ) : photo ? (
        <Image
          src={photo}
          alt={alt}
          fill
          sizes={sizes}
          unoptimized={isRemoteImage(photo)}
          loading={eager ? "eager" : "lazy"}
          className={cn("object-contain", css.lift)}
        />
      ) : (
        <>
          <span aria-hidden="true" className={css.shade} />
          <Image
            src={look.picture}
            alt={alt}
            width={800}
            height={Math.round(800 / look.ratio)}
            sizes={sizes}
            loading={eager ? "eager" : "lazy"}
            className={cn(css.stand, css.lift)}
          />
        </>
      )}
    </span>
  );
}
