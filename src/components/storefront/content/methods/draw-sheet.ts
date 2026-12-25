import { loadArtwork } from "../../home/cup-demo-artwork";
import { PRODUCT_LOOKS } from "../../home/data/product-looks";
import { artworkOf } from "../../home/showcase-print";
import { boxOf, drawSheet, sheetOf, type Stock } from "../../home/showcase-sheet";

import type { LayoutCode } from "@/content/pages/print-methods";

/** The room round the sheet for its shadow, in pixels. */
const BLEED = 24;

/** The goods each layout is shown on: paper cups are never printed on two sides. */
const GOODS: Readonly<Record<LayoutCode, string>> = {
  ONE_SIDE: "CUP_PAPER_WHITE",
  TWO_SIDES: "CUP_PET",
  FULL_WRAP: "CUP_PAPER_WHITE",
};

/** Draws the wall of a cup laid flat with the visitor's print in one layout, as wide as the canvas is shown. */
export async function drawLayout(
  canvas: HTMLCanvasElement,
  layout: LayoutCode,
  { ink, name }: { ink: string; name: string },
) {
  await loadArtwork();
  const look = PRODUCT_LOOKS[GOODS[layout]];
  const { offsetWidth: width, offsetHeight: height } = canvas;
  if (!look || !width) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const print = artworkOf(look, layout, ink, name).flat;
  const stock: Stock = { look, side: 0, front: print, round: print };
  const box = boxOf(sheetOf(stock, layout));
  const long = Math.min(
    (width - 2 * BLEED) / (2 * box.half),
    (height - 2 * BLEED) / (box.foot - box.top),
  );
  const sheet = sheetOf(stock, layout, long);
  const showing = { before: null, mix: 1, facing: 0, dim: 0, picked: 0, pickedBy: 0 };
  drawSheet(
    canvas,
    { sheet, stock, ...showing },
    {
      x: width / 2,
      y: height / 2 - ((box.foot + box.top) / 2) * long,
      ratio,
      fine: true,
      overDark: true,
    },
  );
}
