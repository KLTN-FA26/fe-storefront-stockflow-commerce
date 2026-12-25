"use client";

import { useEffect, useState } from "react";

import { CUP_INKS, loadCupFace } from "@/components/storefront/cup-print";
import { CUP_FACE } from "@/components/storefront/cup-print/fonts";
import { DEFAULT_NAME } from "@/components/storefront/home/cup-demo-artwork";
import { useShownInk } from "@/components/storefront/home/page-ink";
import { useTriedPrint } from "@/components/storefront/home/tried-print";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/cn";

/** The most a spaced capital of the lettering takes, in ems of its size. */
const LETTER = 0.86;

/**
 * The name the visitor typed on the home page, lettered as at the foot of their print: on one line, as large as its
 * length lets it be. Like the print it is never seen in a stand-in face, so it comes once its own is loaded.
 */
export function TriedName({ className }: { className?: string }) {
  const { name } = useTriedPrint();
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const show = () => setLoaded(true);
    loadCupFace().then(show, show);
  }, []);
  const printed = name.trim() || DEFAULT_NAME;
  const size = `min(7svh, calc(34 * var(--u) / ${(printed.length * LETTER).toFixed(2)}))`;
  return (
    <p
      aria-hidden="true"
      className={cn(
        "tracking-widest whitespace-nowrap uppercase transition-opacity duration-300",
        !loaded && "opacity-0",
        className,
      )}
      style={{ fontFamily: CUP_FACE, fontWeight: 650, fontSize: size }}
    >
      {printed}
    </p>
  );
}

/** What stands over the hills: the star of the Christmas inks, the low sun of the others. */
export function TriedLight({ className }: { className?: string }) {
  const hydrated = useHydrated();
  const ink = useShownInk();
  const everyday = CUP_INKS.thuong.some((each) => each.name === ink);
  return (
    <svg
      aria-hidden="true"
      viewBox="-80 -100 160 255"
      className={cn(!hydrated && "[[data-tried=own]_&]:invisible", className)}
    >
      {everyday ? (
        <circle r="80" fill="var(--tried-second)" />
      ) : (
        <path d={STAR} fill="var(--stock-white)" />
      )}
    </svg>
  );
}

/** Eight hollow-sided rays, the one that points down the longest (cup-print/artwork.ts). */
const RAYS = [100, 40, 74, 40, 155, 40, 74, 40];
const at = (eighth: number, long: number) => {
  const turn = (eighth * Math.PI) / 4;
  return `${(long * Math.sin(turn)).toFixed(1)} ${(-long * Math.cos(turn)).toFixed(1)}`;
};
const STAR = `M${RAYS.map((long, i) => `${at(i, long)}L${at(i + 0.5, 13.5)}`).join("L")}Z`;
