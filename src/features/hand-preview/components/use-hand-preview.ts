"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { AT_FIRST, HandPreview, type PreviewState } from "../engine/preview";

import type { Product } from "../engine/things";

/** Begins to draw there; where the browser cannot, that is told instead. */
function begin(
  places: { canvas: HTMLCanvasElement; camera: HTMLElement },
  folder: string,
  tell: (state: PreviewState) => void,
): HandPreview | null {
  try {
    return new HandPreview(places, folder, tell);
  } catch {
    tell({ ...AT_FIRST, camera: "unsupported" });
    return null;
  }
}

/** Runs the hand preview on a canvas for as long as the component is there. */
export function useHandPreview(product: Product, folder: string) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const camera = useRef<HTMLDivElement>(null);
  const preview = useRef<HandPreview | null>(null);
  const [state, setState] = useState(AT_FIRST);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !camera.current) return;
    const made = begin({ canvas: element, camera: camera.current }, folder, setState);
    if (!made) return;
    preview.current = made;
    // for measuring on the computer it is developed on
    if (process.env.NODE_ENV !== "production") Object.assign(window, { handPreview: made });
    const fit = () => {
      const { width, height } = element.getBoundingClientRect();
      const dense = Math.min(window.devicePixelRatio, 2);
      made.resize(Math.round(width * dense), Math.round(height * dense));
    };
    const watch = new ResizeObserver(fit);
    watch.observe(element);
    // the camera's light must not stay on behind a page that is gone or put away
    const leave = () => made.shut();
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      watch.disconnect();
      made.dispose();
      preview.current = null;
      setState(AT_FIRST);
    };
  }, [folder]);

  useEffect(() => void preview.current?.take(product), [product, folder]);

  // the keys turn the thing as soon as it is drawn, unless the visitor is somewhere else by then
  useEffect(() => {
    if (state.drawn && document.activeElement?.contains(canvas.current))
      canvas.current?.focus({ preventScroll: true });
  }, [state.drawn]);

  return {
    canvas,
    camera,
    state,
    open: useCallback(() => void preview.current?.open(), []),
    /** The person's hand against an adult's usual one. */
    size: useCallback((value: number) => {
      if (preview.current) preview.current.size = value;
    }, []),
    spin: useCallback((act: (spin: HandPreview["spin"]) => void) => {
      if (preview.current) act(preview.current.spin);
    }, []),
  };
}
