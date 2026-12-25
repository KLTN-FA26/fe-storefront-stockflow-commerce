"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";

import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/cn";

import { DEFAULT_NAME, inkCalled, SEASON } from "../../home/cup-demo-artwork";
import { isOwn, useTriedPrint } from "../../home/tried-print";

/** The photograph the cup is drawn on (auth/cup-on-canvas.ts). */
const PICTURE = { width: 1200, height: 1500 } as const;
/**
 * The page shows the cup twice and from two sides, given in turns: from the front, and turned so far that the valley
 * between its two hills is in front. The samples are that drawing with the season's first ink and the site's own name.
 */
const SIDES = { front: 0, side: -0.18 } as const;
type Side = keyof typeof SIDES;

async function cupWith(ink: string, text: string, side: Side): Promise<HTMLCanvasElement> {
  const { cupOn } = await import("../../auth/cup-on-canvas");
  const canvas = document.createElement("canvas");
  canvas.width = PICTURE.width;
  canvas.height = PICTURE.height;
  (await cupOn(canvas, { ink, text }, SIDES[side])).free();
  return canvas;
}

/** Shrunk in one go, thin lines come out jagged: by halves first, down to less than twice the size it is shown at. */
function near(picture: HTMLCanvasElement, wide: number): HTMLCanvasElement {
  if (picture.width < wide * 2) return picture;
  const half = document.createElement("canvas");
  half.width = picture.width / 2;
  half.height = picture.height / 2;
  half.getContext("2d")?.drawImage(picture, 0, 0, half.width, half.height);
  return near(half, wide);
}

/** The cup, finished: with the print the visitor tried on the home page, or the sample's. `first`: it is in the first window. */
export function PrintedCup({ side, first = false }: { side: Side; first?: boolean }) {
  const hydrated = useHydrated();
  const tried = useTriedPrint();
  const own = isOwn(tried);
  const ink = inkCalled(tried.ink).colour;
  const text = tried.name.trim() || DEFAULT_NAME;
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!hydrated || !own) return;
    let gone = false;
    const show = async () => {
      const cup = await cupWith(ink, text, side);
      const [here, ctx] = [canvas.current, canvas.current?.getContext("2d")];
      if (gone || !here || !ctx) return;
      const scale = Math.min(1, (here.clientWidth * window.devicePixelRatio) / cup.width);
      here.width = Math.round(cup.width * scale);
      here.height = Math.round(cup.height * scale);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(near(cup, here.width), 0, 0, here.width, here.height);
      here.dataset.drawn = "";
    };
    // Where it cannot be drawn, the sample stays.
    show().catch(() => canvas.current?.removeAttribute("data-drawn"));
    return () => {
      gone = true;
    };
  }, [hydrated, own, ink, text, side]);

  return (
    <span className="relative block">
      <canvas
        ref={canvas}
        className="peer absolute inset-0 size-full opacity-0 transition-opacity duration-300 data-drawn:opacity-100"
      />
      <Image
        src={`/print/cup-${side}-${SEASON}.webp`}
        {...PICTURE}
        alt=""
        loading={first ? "eager" : "lazy"}
        sizes="(min-width: 64rem) 15.5vw, 30vw"
        className={cn(
          "h-auto w-full peer-data-drawn:opacity-0",
          // The visitor's own print is on its way: the sample is not shown before it.
          !hydrated && "[[data-tried=own]_&]:opacity-0",
        )}
      />
    </span>
  );
}
