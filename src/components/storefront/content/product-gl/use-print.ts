"use client";

import { useEffect, useRef, type RefObject } from "react";

import { DEFAULT_NAME } from "@/components/storefront/home/cup-demo-artwork";
import type { ProductCode } from "@/content/pages/products";

import { Place } from "./place";
import { ask, enter, PAUSE } from "./press";

interface PrintOf {
  code: ProductCode;
  /** The photograph of the product, bare. */
  src: string;
  /** The ink of the sample's print, which the picture under the canvas shows. */
  sample: string;
  name: string;
  /** The ink's own colour. */
  colour: string;
  /** The print is the visitor's: it is drawn unasked. */
  own: boolean;
  slip: number;
  dent: number;
}

/** The picture under the canvas shows the bare product to a visitor who has come with a print of their own. */
const isBare = (canvas: HTMLElement) =>
  Boolean(canvas.parentElement?.querySelector("[data-bare]")) &&
  (document.documentElement.dataset.tried === "own" || Boolean(canvas.closest("[data-own]")));

/**
 * Draws a printed product into `canvas` and turns it after the pointer. What is to be printed goes through the page's
 * one press (press.ts), which never works while the page scrolls.
 */
export function usePrint(canvas: RefObject<HTMLCanvasElement | null>, print: PrintOf) {
  const { code, src, sample, name, colour, own, slip, dent } = print;
  const here = useRef<Place | null>(null);
  useEffect(() => {
    const target = canvas.current;
    const region =
      target?.closest<HTMLElement>("[data-turns]") ??
      target?.closest<HTMLElement>("[data-product]");
    // A test's page has no screen to draw for.
    if (!target || !region || typeof window.matchMedia !== "function") return;
    const under = isBare(target) ? null : { name: DEFAULT_NAME, colour: sample };
    const place = new Place(target, region, { code, src, slip, dent, under }, ask);
    const leave = enter(place);
    here.current = place;

    const onPoint = (event: PointerEvent) => {
      // The page going by under a hand that rests sends these too.
      if (!event.movementX && !event.movementY) return;
      if (!place.open) {
        place.open = true;
        ask();
      }
      const box = region.getBoundingClientRect();
      place.point(Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)));
    };
    const onLeave = () => place.leave();
    const watch = new IntersectionObserver(([entry]) => {
      place.seen = entry?.isIntersecting ?? false;
    });
    watch.observe(target);
    const sizes = new ResizeObserver(() => place.fit());
    sizes.observe(target);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      region.addEventListener("pointermove", onPoint);
      region.addEventListener("pointerleave", onLeave);
    }
    return () => {
      here.current = null;
      leave();
      watch.disconnect();
      sizes.disconnect();
      region.removeEventListener("pointermove", onPoint);
      region.removeEventListener("pointerleave", onLeave);
    };
  }, [canvas, code, src, sample, slip, dent]);

  useEffect(() => {
    const place = here.current;
    if (!place) return;
    const typed = place.wanted !== null && place.wanted.name !== name;
    place.wanted = { name, colour };
    if (own || place.worn !== null || place.product.under === null) place.open = true;
    if (place.open) ask(typed ? PAUSE : 0);
  }, [name, colour, own, sample]);
}
