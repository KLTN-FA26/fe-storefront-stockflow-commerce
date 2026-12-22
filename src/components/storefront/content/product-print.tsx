"use client";

import { useRef } from "react";

import { DEFAULT_NAME, inkCalled, INKS } from "@/components/storefront/home/cup-demo-artwork";
import { isOwn, useTriedPrint } from "@/components/storefront/home/tried-print";

import { usePrint } from "./product-gl/use-print";

import type { ProductCode } from "@/content/pages/products";

/** The name printed on every picture of these pages until the visitor tries one of their own. */
export const SAMPLE_NAME = DEFAULT_NAME;

/**
 * A product with its print, drawn over its photograph with the home page's own artwork, so a cup looks the same
 * wherever it stands. The cup turns about its axis after the pointer; a bag, which has one face, only catches the
 * light. Without a script the picture under it remains.
 */
export function ProductPrint({
  code,
  src,
  ink,
  shelf = false,
  pictured = false,
  slip = 0,
  dent = 0,
}: {
  code: ProductCode;
  /** The product's photograph, bare. */
  src: string;
  /** Which of the inks on offer it shows until the visitor picks one on the home page. */
  ink: 0 | 1;
  /** It stands on a shelf, with its shadow and its likeness there. */
  shelf?: boolean;
  /** The caller shows the same picture, with the sample's print, under it. */
  pictured?: boolean;
  /** 0 to 1: how far the print is out of its place, and how far the wall has given. */
  slip?: number;
  dent?: number;
}) {
  const tried = useTriedPrint();
  const own = isOwn(tried);
  const canvas = useRef<HTMLCanvasElement>(null);
  usePrint(canvas, {
    code,
    src,
    name: own ? tried.name.trim() || SAMPLE_NAME : SAMPLE_NAME,
    colour: (own ? inkCalled(tried.ink) : INKS[ink]!).colour,
    shelf,
    waits: pictured && !own,
    slip,
    dent,
  });
  return (
    <canvas
      ref={canvas}
      width={1}
      height={1}
      aria-hidden="true"
      className="peer absolute inset-x-0 top-0 h-[115.556%] w-full opacity-0 data-drawn:opacity-100"
    />
  );
}
