"use client";

import Image from "next/image";
import { type PointerEvent, useCallback, useEffect, useRef } from "react";

import { DEFAULT_NAME, inkCalled } from "@/components/storefront/home/cup-demo-artwork";
import { useShownInk } from "@/components/storefront/home/page-ink";
import { PAGE_INKS } from "@/components/storefront/home/page-inks";
import { isOwn, useTriedPrint } from "@/components/storefront/home/tried-print";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/cn";

import { CUP_PICTURE, cupOn, type Cup, type CupPrint } from "./cup-on-canvas";

/**
 * The cup with the page's ink and the site's own name: the canvas below as it was drawn, saved with
 * `toDataURL("image/webp", 0.94)`. To be saved anew when the photograph, the design or the page's ink changes.
 */
const SAMPLE = {
  src: "/print/cup-front-account.webp",
  ink: inkCalled(PAGE_INKS.account).colour,
  text: DEFAULT_NAME,
} as const;
const isSample = ({ ink, text }: CupPrint) => ink === SAMPLE.ink && text === SAMPLE.text;

/**
 * The visitor's cup, in the ink and with the name they tried on the home page; until they have tried one, `name` is
 * printed on it. The sample stands there as a picture, so the page is whole from its first frame; whatever differs from
 * it is drawn. A new name comes round from the far side of the cup, and the cup follows the pointer a little. `round`:
 * it is turned once about itself, looked at from all sides before it goes out.
 */
export function TriedCup({
  name = "",
  round = false,
  className,
}: {
  name?: string;
  round?: boolean;
  className?: string;
}) {
  const hydrated = useHydrated();
  const tried = useTriedPrint();
  const own = isOwn(tried);
  const typed = tried.name.trim() || DEFAULT_NAME;
  const text = typed === DEFAULT_NAME ? name || DEFAULT_NAME : typed;
  const ink = inkCalled(useShownInk()).colour;

  const canvas = useRef<HTMLCanvasElement>(null);
  /** What stands there before anything turns: known once the browser has read what the visitor tried. */
  const first = useRef<CupPrint>(null);
  const drawn = useRef<Promise<Cup | null>>(null);
  const cup = useCallback(async () => {
    if (!canvas.current || !first.current) return null;
    // Where it cannot be drawn, the sample stays.
    drawn.current ??= cupOn(canvas.current, first.current).catch(() => null);
    return drawn.current;
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const print = { ink, text };
    first.current ??= print;
    if (!drawn.current && isSample(print)) return;
    void cup().then((it) => it?.wear(print));
  }, [hydrated, ink, text, cup]);
  useEffect(() => {
    // Made ready as soon as the visitor enters the form, when nothing on the page moves yet.
    const ready = () => void cup();
    document.addEventListener("focusin", ready, { once: true });
    return () => document.removeEventListener("focusin", ready);
  }, [cup]);
  useEffect(() => {
    if (round) void cup().then((it) => it?.round());
  }, [round, cup]);
  useEffect(
    () => () => {
      void drawn.current?.then((it) => it?.free());
      drawn.current = null;
    },
    [],
  );

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const across = (event.clientX - left) / width - 0.5;
    void cup().then((it) => it?.aim(across));
  };

  return (
    <div
      role="img"
      aria-label={`Ly giấy in thương hiệu ${text}`}
      onPointerMove={onPointerMove}
      onPointerLeave={() => void drawn.current?.then((it) => it?.aim(0))}
      className={cn("aspect-[4/5] min-w-0", className)}
    >
      <canvas
        ref={canvas}
        {...CUP_PICTURE}
        className={cn(
          "peer absolute inset-0 size-full opacity-0 data-drawn:opacity-100",
          own && "transition-opacity duration-300",
        )}
      />
      <Image
        src={SAMPLE.src}
        alt=""
        {...CUP_PICTURE}
        loading="eager"
        fetchPriority="high"
        sizes="(min-width: 64rem) 62vh, 1px"
        className={cn(
          "peer-data-drawn:opacity-0",
          // The visitor's own print is on its way: the sample is not shown before it.
          hydrated ? own && "opacity-0" : "[[data-tried=own]_&]:opacity-0",
        )}
      />
    </div>
  );
}
