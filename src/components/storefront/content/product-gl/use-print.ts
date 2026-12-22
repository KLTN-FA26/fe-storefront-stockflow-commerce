"use client";

import { useEffect, type RefObject } from "react";

import { loadArtwork } from "@/components/storefront/home/cup-demo-artwork";
import { PRODUCT_LOOKS } from "@/components/storefront/home/data/product-looks";
import { artworkOf, drawPrinted, PICTURE } from "@/components/storefront/home/showcase-print";

import { follow, run } from "./damped";
import { ProductRenderer, TALL, type Pose, type Textures } from "./renderer";

import type { ProductCode } from "@/content/pages/products";

export interface PrintOf {
  code: ProductCode;
  /** The photograph of the product, bare. */
  src: string;
  name: string;
  /** The ink's own colour. */
  colour: string;
  /** It stands on a shelf: with its shadow and its likeness in the surface. */
  shelf: boolean;
  /** The same picture stands under it, so nothing is drawn until the pointer comes. */
  waits: boolean;
  slip: number;
  dent: number;
}

/** How far a cup goes round, in turns, for the pointer from side to side. */
const POINTED = 0.22;
/** How much brighter a bag is where the light lies on it. */
const SHEEN = 0.13;
/** No canvas is drawn finer than this across, so a frame stays cheap on any screen. */
const MOST = 640;

let renderer: ProductRenderer | null | undefined;
const surface = () => {
  if (renderer === undefined || renderer?.lost) renderer = ProductRenderer.create();
  return renderer;
};

async function photograph(src: string): Promise<HTMLImageElement> {
  const photo = new Image();
  photo.src = src;
  await photo.decode();
  return photo;
}

/** `task` when the browser has nothing better to do; Safari has no such moment, there it is a moment later. */
const whenIdle = (task: () => void) => {
  if (typeof requestIdleCallback === "function") requestIdleCallback(task, { timeout: 2000 });
  else setTimeout(task, 200);
};

/**
 * Draws the printed product into `canvas` and turns it after the pointer. Nothing is drawn because the page scrolls:
 * reading the photographs and building their textures would hold up the very scroll that brings them in.
 */
export function usePrint(canvas: RefObject<HTMLCanvasElement | null>, print: PrintOf) {
  const { code, src, name, colour, shelf, waits, slip, dent } = print;
  useEffect(() => {
    const target = canvas.current;
    const look = PRODUCT_LOOKS[code];
    // A test's page has no screen to draw for.
    if (!target || !look || typeof window.matchMedia !== "function") return;
    const cup = look.shape === "CUP";
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const region =
      target.closest<HTMLElement>("[data-turns]") ?? target.closest<HTMLElement>("[data-product]");
    if (!region) return;
    const pose = { turn: 0, lamp: 0, at: 0.5 };
    const goal = { turn: 0, lamp: 0, at: 0.5 };
    let made: Textures | null = null;
    let seen = false;
    let gone = false;
    let asked = false;
    let stop = () => {};

    const draw = () => {
      const gl = surface();
      if (!made || !gl) return;
      const now: Pose = { turn: pose.turn, slip, dent, lamp: [pose.at, pose.lamp] };
      gl.draw(target, code, made, now, shelf);
    };
    const step = (seconds: number) => {
      if (!seen || gone) return false;
      pose.turn = follow(pose.turn, goal.turn, seconds);
      pose.lamp = follow(pose.lamp, goal.lamp, seconds);
      pose.at = follow(pose.at, goal.at, seconds);
      draw();
      return pose.turn !== goal.turn || pose.lamp !== goal.lamp || pose.at !== goal.at;
    };
    const wake = () => {
      if (made && seen) stop = run(step);
    };
    const onPoint = (event: PointerEvent) => {
      load();
      const box = region.getBoundingClientRect();
      const across = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width));
      if (cup) goal.turn = -(across - 0.5) * POINTED;
      else [goal.at, goal.lamp] = [across, SHEEN];
      wake();
    };
    const onLeave = () => {
      goal.turn = goal.lamp = 0;
      wake();
    };

    const size = () => {
      const wide = Math.min(MOST, Math.round(target.clientWidth * devicePixelRatio));
      if (!wide || wide === target.width) return;
      target.width = wide;
      target.height = Math.round(wide * (PICTURE.height / PICTURE.width) * TALL);
      draw();
    };
    const load = () => {
      if (asked || gone) return;
      asked = true;
      void Promise.all([photograph(src), loadArtwork()])
        .then(([photo]) => {
          if (gone) return;
          const art = artworkOf(look, "FULL_WRAP", colour, name);
          const gl = surface();
          if (gl) {
            made = gl.textures(photo, art, cup);
            size();
            draw();
          } else {
            // Without WebGL the home page's still drawing.
            target.width = PICTURE.width;
            target.height = PICTURE.height + PICTURE.floor;
            drawPrinted(target, photo, look, art, 0, shelf);
          }
          target.dataset.drawn = "";
          wake();
        })
        .catch(() => undefined);
    };
    if (!waits) whenIdle(load);

    const watch = new IntersectionObserver(([entry]) => {
      seen = entry?.isIntersecting ?? false;
      wake();
    });
    watch.observe(target);
    const sizes = new ResizeObserver(size);
    sizes.observe(target);
    if (!still) {
      region.addEventListener("pointermove", onPoint);
      region.addEventListener("pointerleave", onLeave);
    }
    return () => {
      gone = true;
      stop();
      watch.disconnect();
      sizes.disconnect();
      region.removeEventListener("pointermove", onPoint);
      region.removeEventListener("pointerleave", onLeave);
      if (made) surface()?.free(made);
    };
  }, [canvas, code, src, name, colour, shelf, waits, slip, dent]);
}
