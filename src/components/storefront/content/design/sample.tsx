"use client";

import { useEffect, useRef } from "react";

import { loadCupFace } from "../../cup-print";
import { useShownInk } from "../../home/page-ink";
import { useTriedPrint } from "../../home/tried-print";
import { drawSample } from "./draw-sample";

/** The visitor's print as a picture of so many points an inch comes out, enlarged to the box it is put in. */
export function Sample({ dpi, className }: { dpi: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { name } = useTriedPrint();
  const ink = useShownInk();
  useEffect(() => {
    const shown = canvas.current;
    if (!shown) return;
    let gone = false;
    let drawn = 0;
    const draw = () => {
      const { width, height } = shown.getBoundingClientRect();
      const aspect = width / height;
      if (gone || !(aspect > 0) || Math.abs(aspect - drawn) < 0.01) return;
      drawn = aspect;
      drawSample(shown, { ink, name, dpi, aspect });
    };
    const sizes = new ResizeObserver(draw);
    const start = () => !gone && sizes.observe(shown);
    loadCupFace().then(start, start);
    return () => {
      gone = true;
      sizes.disconnect();
    };
  }, [dpi, ink, name]);
  return <canvas ref={canvas} aria-hidden="true" className={className} />;
}
