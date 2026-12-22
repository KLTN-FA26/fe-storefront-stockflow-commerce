"use client";

import { useEffect, useRef } from "react";

import { INKS, LETTERING } from "@/components/storefront/home/cup-demo-artwork";
import { PRODUCT_LOOKS } from "@/components/storefront/home/data/product-looks";
import { artworkOf, drawPrinted, PICTURE } from "@/components/storefront/home/showcase-print";
import { isOwn, useTriedPrint } from "@/components/storefront/home/tried-print";

import type { ProductCode } from "@/content/pages/products";

export type InkName = (typeof INKS)[number]["name"] | "Trắng";
const inkOf = (name: InkName) => INKS.find((ink) => ink.name === name)?.colour ?? "#f4efe5";

/**
 * The print of a product, laid over its photograph by the home page's own drawing (`cup-demo-artwork.ts`), so a cup
 * looks the same wherever it stands. Without a script the bare photograph under it remains.
 */
export function ProductPrint({
  code,
  src,
  name,
  ink,
  wrap = false,
}: {
  code: ProductCode;
  /** The product's photograph. */
  src: string;
  /** Until the visitor tries a name and an ink of their own on the home page: then theirs are printed. */
  name: string;
  ink: InkName;
  /** Printed all round, not only a mark on the front. */
  wrap?: boolean;
}) {
  const tried = useTriedPrint();
  const own = isOwn(tried);
  const text = own ? tried.name.trim() || name : name;
  const colour = own ? (INKS[tried.swatch] ?? INKS[0]).colour : inkOf(ink);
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
      .then(() => document.fonts.load(LETTERING, text))
      .then(() => {
        if (gone || !canvas.current) return;
        const art = artworkOf(wrap ? "FULL_WRAP" : "ONE_SIDE", colour, text);
        drawPrinted(canvas.current, photo, look, art, 0, false);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [code, src, text, colour, wrap]);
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
