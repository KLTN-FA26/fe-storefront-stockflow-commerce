"use client";

import { useEffect, useMemo, useState } from "react";

import { useDebouncedValue } from "@/hooks/use-debounced-value";

import { BARE, isWhiteStock } from "../../engine";
import { frontOf, straightened } from "../../samples/front";
import { THUMB_PAPER } from "./artwork-thumb";
import type { ThumbLook } from "./sample-thumb";
import { useSampleProduct, useSamplesState } from "./samples-context";
import { useDesignOneInk, useStudio } from "./studio-context";
import { usePaperColours } from "./use-paper-colours";

/** The thumbnails follow the typing once it pauses: the design itself follows every letter. */
const TYPING_PAUSE_MS = 250;

/** Counts the images and fonts that arrive: whatever was drawn without them is drawn again. */
function useArrivals(): number {
  const { repaint } = useStudio();
  const [arrivals, setArrivals] = useState(0);
  useEffect(
    () =>
      repaint.subscribe((_codes, cause) => {
        if (cause === "repaint") setArrivals((count) => count + 1);
      }),
    [repaint],
  );
  return arrivals;
}

/** What the samples look like on this product now, and the proportions of its front; null for a product without one. */
export function useSampleLook(): { look: ThumbLook; ratio: number } | null {
  const { template } = useStudio();
  const words = useDebouncedValue(
    useSamplesState((state) => state.words),
    TYPING_PAUSE_MS,
  );
  const palette = useSamplesState((state) => state.palette);
  const flat = useSampleProduct();
  const product = useMemo(() => straightened(flat), [flat]);
  const front = useMemo(() => frontOf(product), [product]);
  const stock = usePaperColours()[front?.code ?? "BODY"];
  const paper = stock ?? (isWhiteStock(template) ? BARE : THUMB_PAPER);
  const ink = useDesignOneInk()?.color;
  const arrivals = useArrivals();
  const look = useMemo(
    () => ({ words, palette, product, paper, ink, arrivals }),
    [words, palette, product, paper, ink, arrivals],
  );
  return front && { look, ratio: front.view.width / front.view.height };
}
