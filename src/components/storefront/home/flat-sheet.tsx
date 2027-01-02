"use client";

import { type Ref, useEffect, useImperativeHandle, useRef } from "react";

import type { PrintLayout, PrintShape } from "./data/print-facts";
import css from "./product-showcase.module.css";
import type { ShelfProduct } from "./showcase/facts";
import type { Item } from "./showcase/printing";
import { BLEED, mountSheet, type SheetView } from "./showcase/sheet-view";

/**
 * What is written at the sheet: under its first area, under its second, and at the foot of the seam. An area's name can
 * be pressed: the product turns to it. What is only a place of the material cannot.
 */
const SEAM = "Đường nối";
const LABELS: Record<PrintShape, Record<PrintLayout, readonly [string, string, string]>> = {
  CUP: {
    ONE_SIDE: ["Vùng in", "", ""],
    TWO_SIDES: ["Mặt trước", "Mặt sau", ""],
    FULL_WRAP: ["Vùng in", "", SEAM],
  },
  BAG: {
    ONE_SIDE: ["Mặt trước", "Mặt sau", ""],
    TWO_SIDES: ["Mặt trước", "Mặt sau", ""],
    FULL_WRAP: ["Mặt trước", "Mặt sau", ""],
  },
  // Only the last is shown (showcase/facts.ts): a print on the lid is not on this sheet.
  BOX: {
    ONE_SIDE: ["", "", ""],
    TWO_SIDES: ["", "", ""],
    FULL_WRAP: ["Mặt trước", "Mặt sau", ""],
  },
};
const printed = (shape: PrintShape, layout: PrintLayout, index: number) =>
  index < 2 && !(shape === "BAG" && layout === "ONE_SIDE" && index === 1);

export type SheetHandle = Pick<SheetView, "ask" | "leave">;

/** The front product's sheet laid flat, with its names; what it does is in showcase/sheet-view.ts. */
export function FlatSheet({
  ref,
  product,
  layout,
  frameMm,
  ink,
  name,
  products,
  dressed,
  redraw,
}: {
  ref: Ref<SheetHandle>;
  product: ShelfProduct;
  layout: PrintLayout;
  frameMm: number | undefined;
  ink: string;
  name: string;
  products: readonly ShelfProduct[];
  /** The product in front as it stands now, and to draw it again. */
  dressed: () => Item | undefined;
  redraw: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<(HTMLSpanElement | null)[]>([]);
  const view = useRef<SheetView | null>(null);
  const front = useRef({ dressed, redraw });
  useEffect(() => {
    front.current = { dressed, redraw };
  });

  useEffect(() => {
    if (!canvas.current) return;
    const made = mountSheet({
      canvas: canvas.current,
      labels: labels.current,
      dressed: () => front.current.dressed(),
      redraw: () => front.current.redraw(),
    });
    view.current = made;
    return () => {
      made.dispose();
      view.current = null;
    };
  }, []);
  useEffect(() => {
    if (ink) view.current?.show({ product, layout, frameMm, ink, name, products });
  }, [product, layout, frameMm, ink, name, products]);
  useImperativeHandle(ref, () => ({
    ask: () => view.current?.ask(),
    leave: () => view.current?.leave(),
  }));

  const leave = () => view.current?.leave();
  // A plastic cup is printed as a cup: nothing is glued, the print's two ends leave a gap.
  const moulded = product.look.surface === "plastic";
  return (
    <div className={css.flat}>
      <canvas
        ref={canvas}
        aria-hidden
        style={{ left: -BLEED, top: -BLEED }}
        onPointerMove={(event) => {
          const { left, top } = event.currentTarget.getBoundingClientRect();
          view.current?.pointUnder(event.clientX - left, event.clientY - top);
        }}
        onPointerLeave={leave}
      />
      {LABELS[product.shape][layout].map((text, index) => {
        const point = () => view.current?.pointAtArea(index);
        return (
          <span
            key={index}
            ref={(node) => {
              labels.current[index] = node;
            }}
          >
            {!text ? null : printed(product.shape, layout, index) ? (
              <button
                key={text}
                type="button"
                className="text-note"
                onClick={point}
                onFocus={point}
                onPointerEnter={point}
                onPointerLeave={leave}
                onBlur={leave}
              >
                {text}
              </button>
            ) : (
              <b key={text} className="text-note">
                {text === SEAM && moulded ? "Khe hở" : text}
              </b>
            )}
          </span>
        );
      })}
    </div>
  );
}
