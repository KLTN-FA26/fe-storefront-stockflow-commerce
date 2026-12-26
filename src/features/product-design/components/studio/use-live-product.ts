"use client";

import { useState, type ComponentType } from "react";

import {
  buildProductCopy,
  type MeasuredModel,
  type PrintAreaCode,
  type ProductCopy,
} from "../../engine";
import { homeAround } from "./home-around";
import { useStudio } from "./studio-context";

/** The product as it is drawn right now, for a look at it outside the studio. */
export type LiveProduct = {
  title: string;
  model: MeasuredModel;
  /** How far round from its home view the customer sees it now, radians, going to its right. */
  turned: number;
  build(): Promise<ProductCopy>;
  /** Tells of every texture that is painted anew; returns the unsubscribe. */
  onPaint(tell: (art: HTMLCanvasElement) => void): () => void;
};

/** Shows the product in the customer's hand until `onClose`; the app composes it. */
export type InHand = ComponentType<{ product: LiveProduct; onClose: () => void }>;

/**
 * What the 3D view lends of its product: `lend` makes it of the textures the view shows and of the side it shows,
 * `painted` passes on that a texture was painted anew. Whoever has it builds a model of its own, so the view goes on with
 * the one it has.
 */
export function useLiveProduct() {
  const { design, editor, printConfig, surfaces, template } = useStudio();
  const [listeners] = useState(() => new Set<(art: HTMLCanvasElement) => void>());
  const { model } = template;

  const painted = (art: HTMLCanvasElement) => listeners.forEach((tell) => tell(art));
  const lend = (
    textures: ReadonlyMap<PrintAreaCode, HTMLCanvasElement>,
    turned: number,
  ): LiveProduct | null =>
    model.kind === "gltf"
      ? null
      : {
          title: design.product.title,
          model,
          turned,
          build: () =>
            buildProductCopy({
              model,
              surfaces,
              model3d: printConfig.model3d,
              artOf: (code) => textures.get(code),
              around: homeAround({ editor, printConfig, template, surfaces }),
            }),
          onPaint(tell) {
            listeners.add(tell);
            return () => void listeners.delete(tell);
          },
        };
  return { painted, lend };
}
