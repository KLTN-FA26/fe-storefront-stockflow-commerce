"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";

import { Skeleton } from "@/components/shared";
import { useSeen } from "@/hooks/use-seen";
import { whenIdle } from "@/lib/when-idle";

import type { Hex } from "../../engine";
import { readArts, type ArtBook } from "../../samples/art";
import type { SampleProduct } from "../../samples/cells";
import { frontOf } from "../../samples/front";
import { artOf } from "../../samples/layout";
import type { Sample } from "../../samples/samples";
import { dressed, sampleFacesKey, type SampleLook } from "./sample-dressing";
import { useStudio, type StudioServices } from "./studio-context";
import { paintSurface } from "./studio-paint";
import { useFaceStates } from "./use-font-status";

/** What every thumbnail of a gallery is drawn with; another object when any of it changes. */
export type ThumbLook = SampleLook & {
  /** The product with a cup's wall laid out straight (`straightened`). */
  product: SampleProduct;
  /** The colour of the stock. */
  paper: Hex;
  /**
   * Read from the studio when a thumbnail is painted, and here so that it is painted again: the one ink, the
   * images.
   */
  ink: Hex | undefined;
  arrivals: number;
};

/**
 * Paints `sample` on the front of the product the way the studio would put it on the design, as wide as the canvas
 * is shown.
 */
function paintSample(
  canvas: HTMLCanvasElement,
  services: StudioServices,
  { sample, art }: { sample: Sample; art: ArtBook },
  { product, paper, ...look }: ThumbLook,
): void {
  const front = frontOf(product, sample.look.around);
  if (!front) return;
  let count = 0;
  const newId = () => `thumb-${count++}`;
  const { document: doc } = services.editor.store.getState();
  const document = dressed(services, doc, { sample, art }, look, { product, newId });
  paintSurface(
    canvas,
    {
      ...services,
      surfaces: product.surfaces,
      // Its own: what the sheet has rasterised must not make room for thumbnails.
      layerCache: new Map(),
      livePreview: { ...services.livePreview, document },
    },
    front.code,
    "preview",
    (canvas.clientWidth * window.devicePixelRatio) / front.view.width,
    { view: front.view, underlay: paper, keepLayers: false },
  );
}

/**
 * A sample on the front of the customer's own product with their name on it, drawn when it comes into sight and nothing
 * else is going on. Decorative: the control around it carries the name.
 */
export function SampleThumb({
  sample,
  look,
  ratio,
}: {
  sample: Sample;
  look: ThumbLook;
  /** The width of the product's front by its height. */
  ratio: number;
}) {
  const services = useStudio();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [frame, isSeen] = useSeen<HTMLSpanElement>();
  const { ready } = useFaceStates(
    useMemo(() => sampleFacesKey(sample, services), [sample, services]),
  );
  const [isPainted, setPainted] = useState(false);
  const paint = useEffectEvent((art: ArtBook) => {
    if (!canvas.current) return;
    paintSample(canvas.current, services, { sample, art }, look);
    setPainted(true);
  });

  useEffect(() => {
    if (!isSeen || !ready) return;
    let isOver = false;
    const cancel = whenIdle(() => {
      void readArts(artOf(sample)).then(
        (art) => {
          if (!isOver) paint(art);
        },
        // Pressed, it says that it cannot be fetched.
        () => undefined,
      );
    });
    return () => {
      isOver = true;
      cancel();
    };
  }, [isSeen, ready, sample, look]);

  return (
    <span ref={frame} className="relative block w-full" style={{ aspectRatio: ratio }}>
      {isPainted ? null : <Skeleton className="absolute inset-0 rounded-none" />}
      <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
    </span>
  );
}
