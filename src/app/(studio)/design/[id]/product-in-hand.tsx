"use client";

import { useMemo } from "react";

import { HandPreviewDialog, type Product } from "@/features/hand-preview";
import type { LiveProduct } from "@/features/product-design/components/studio/use-live-product";

/** Where the hand tracker's files are served (`public/hand-preview`). */
const FOLDER = "/hand-preview/";

function bodyOf(model: LiveProduct["model"]): Product["body"] {
  const height = model.heightMm;
  if (model.kind === "parametric-cup") {
    const [bottom, top] = [model.bottomDiameterMm / 2, model.topDiameterMm / 2];
    return { kind: "round", bottom, top, height };
  }
  const depth = model.kind === "parametric-bag" ? model.gussetMm : model.depthMm;
  return { kind: "square", width: model.widthMm, depth, height };
}

/** The product as it is drawn right now in the customer's hand, by the camera: the two features meet only here. */
export function ProductInHand({ product, onClose }: { product: LiveProduct; onClose: () => void }) {
  const held = useMemo(
    (): Product => ({
      name: product.title,
      body: bodyOf(product.model),
      turned: product.turned,
      build: product.build,
      onPaint: product.onPaint,
    }),
    [product],
  );
  return <HandPreviewDialog product={held} folder={FOLDER} onClose={onClose} />;
}
