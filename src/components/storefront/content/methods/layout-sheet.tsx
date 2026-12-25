"use client";

import { useEffect, useRef } from "react";

import { inkCalled } from "../../home/cup-demo-artwork";
import { useShownInk } from "../../home/page-ink";
import { useTriedPrint } from "../../home/tried-print";

import type { LayoutCode } from "@/content/pages/print-methods";

/** The wall of a cup laid flat, printed in one layout with the name and the ink the visitor tries. For the eye only. */
export function LayoutSheet({ code }: { code: LayoutCode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { name } = useTriedPrint();
  const ink = useShownInk();
  useEffect(() => {
    const element = canvas.current;
    if (!element || typeof requestIdleCallback !== "function") return;
    let gone = false;
    const draw = async () => {
      const { drawLayout } = await import("./draw-sheet");
      if (!gone) await drawLayout(element, code, { ink: inkCalled(ink).colour, name });
    };
    const id = requestIdleCallback(() => void draw());
    return () => {
      gone = true;
      cancelIdleCallback(id);
    };
  }, [code, ink, name]);
  return <canvas ref={canvas} aria-hidden="true" className="block aspect-[1.9] w-full" />;
}
