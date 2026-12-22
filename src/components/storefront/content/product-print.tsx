"use client";

import { useEffect, useRef } from "react";

import { inkCalled, INKS, loadArtwork } from "@/components/storefront/home/cup-demo-artwork";
import { PRODUCT_LOOKS } from "@/components/storefront/home/data/product-looks";
import { artworkOf, drawPrinted, PICTURE } from "@/components/storefront/home/showcase-print";
import { isOwn, useTriedPrint } from "@/components/storefront/home/tried-print";

import type { ProductCode } from "@/content/pages/products";

/**
 * The print of a product, laid over its photograph by the home page's own drawing (`cup-demo-artwork.ts`), so a cup
 * looks the same wherever it stands. Without a script the bare photograph under it remains.
 */
export function ProductPrint({
  code,
  src,
  name,
  ink,
}: {
  code: ProductCode;
  /** The product's photograph. */
  src: string;
  /** Until the visitor tries a name and an ink of their own on the home page: then theirs are printed. */
  name: string;
  /** Which of the inks on offer it shows until then. */
  ink: 0 | 1;
}) {
  const tried = useTriedPrint();
  const own = isOwn(tried);
  const text = own ? tried.name.trim() || name : name;
  const colour = (own ? inkCalled(tried.ink) : INKS[ink]!).colour;
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const look = PRODUCT_LOOKS[code];
    if (!look) return;
    let gone = false;
    const photo = new Image();
    const arrived = new Promise((resolve, reject) => {
      photo.onload = resolve;
      photo.onerror = reject;
    });
    photo.src = src;
    // The name is never drawn in a stand-in face.
    void arrived
      .then(loadArtwork)
      .then(() => {
        if (gone || !canvas.current) return;
        const art = artworkOf(look, "FULL_WRAP", colour, text);
        drawPrinted(canvas.current, photo, look, art, 0, false);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [code, src, text, colour]);
  return (
    <canvas
      ref={canvas}
      width={PICTURE.width}
      height={PICTURE.height}
      aria-hidden="true"
      className="absolute inset-0 size-full"
    />
  );
}
