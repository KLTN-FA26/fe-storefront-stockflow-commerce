"use client";

import { useEffect, useRef, useState } from "react";

import { LANDING_ASSETS } from "../data/landing-assets";
import { useShopName } from "../shop-name";
import { drawCupComposite } from "./cup-composite";

/** The cup of the opening once more, with the name typed there, wherever it stands still. Drawn once it comes near. */
export function NamedCup({ width = 800 }: { width?: number }) {
  const { ink, printedName } = useShopName();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    const host = canvas.current;
    if (!host) return;
    const watcher = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        watcher.disconnect();
        const image = new Image();
        image.onload = () => setPhoto(image);
        image.src = LANDING_ASSETS.C1.src;
      },
      { rootMargin: "800px 0px" },
    );
    watcher.observe(host);
    return () => watcher.disconnect();
  }, []);
  useEffect(() => {
    if (canvas.current && photo && ink)
      drawCupComposite(canvas.current, { photo, ink, text: printedName });
  }, [photo, ink, printedName]);
  return (
    <canvas
      ref={canvas}
      width={width}
      height={width * 1.25}
      role="img"
      aria-label={`Ly giấy in thương hiệu ${printedName}`}
    />
  );
}
