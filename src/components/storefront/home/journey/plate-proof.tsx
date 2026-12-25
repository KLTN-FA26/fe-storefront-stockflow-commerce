"use client";

import { useEffect, useRef } from "react";

import { BLANKS, PLATE_HEIGHT, PLATE_WIDTH, printBlank, WHOLE } from "./blanks-print";
import { printBand } from "./cup-composite";
import css from "./journey.module.css";

/** The visitor's print on the blanks alone, over their photograph in the page; the film has it in its own (plate-print.ts). */
export function PlateProof({ ink, name }: { ink: string; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !ink) return;
    ctx.clearRect(0, 0, PLATE_WIDTH, PLATE_HEIGHT);
    for (const blank of BLANKS) printBlank(ctx, blank, printBand(ink, name), WHOLE, blank.blur);
  }, [ink, name]);
  return (
    <canvas
      ref={canvas}
      aria-hidden
      width={PLATE_WIDTH}
      height={PLATE_HEIGHT}
      className={css.proof}
    />
  );
}
