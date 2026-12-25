import type { ProductCode } from "@/content/pages/products";

import type { Part, ProductRenderer, Textures } from "../../content/product-gl/renderer";
import type { PrintLayout } from "../data/print-facts";
import type { ProductLook } from "../data/product-looks";
import { type Artwork, artworkOf, drawPrinted, PICTURE } from "../showcase-print";
import { type Lit, pickOut } from "./pick-out";
import type { Stretch } from "./work-queue";

/** A product as it is shown: its photograph, the print it wears, and the one it is being given. */
export interface Dressed {
  code: ProductCode;
  look: ProductLook;
  /** Kept only where there is no WebGL. */
  photo: ImageBitmap | null;
  made: Textures | null;
  art: Artwork | null;
  next: { art: WebGLTexture; from: number; show: number } | null;
  /** How far a cup has gone round, in turns. */
  turn: number;
  /** The stretch of it picked out on its sheet. */
  lit: Lit;
}

/** How high the photograph is, and its picture with the strip of floor, in widths of it. */
export const HIGH = PICTURE.height / PICTURE.width;
export const TALL = HIGH + PICTURE.floor / PICTURE.width;

export const bare = (code: ProductCode, look: ProductLook): Dressed => ({
  code,
  look,
  photo: null,
  made: null,
  art: null,
  next: null,
  turn: 0,
  lit: { from: 0, to: 0, by: 0 },
});

/** Its photograph, decoded beside the page. The pictures the film is about to come to go first. */
export async function fetchPhoto(src: string): Promise<ImageBitmap> {
  const answer = await fetch(src, { priority: "low" });
  if (!answer.ok) throw new Error(`${src}: ${answer.status}`);
  return createImageBitmap(await answer.blob());
}

/** Whether what it is drawn from is still there: a driver that starts anew takes it away. */
export const intact = (each: Dressed) => Boolean(each.made ? !each.made.by.lost : each.photo);

/** Gives it a print, at once. */
export function dress(each: Dressed, layout: PrintLayout, ink: string, name: string) {
  each.art = artworkOf(each.look, layout, ink, name);
  each.next = null;
  each.turn = 0;
}

/** Sends its print to the graphics card in place of the one before. */
export function sendPrint(gl: ProductRenderer, each: Dressed, photo?: ImageBitmap) {
  if (!each.art) return;
  const round = each.look.shape === "CUP";
  if (photo) {
    each.made = gl.textures(photo, each.art, round);
    photo.close();
  } else if (each.made && !gl.lost) {
    gl.free(each.made.art);
    each.made.art = gl.texture(each.art.flat, round);
  }
}

const STILL = { slip: 0, dent: 0, lamp: [0.5, 0] } as const;

/**
 * Draws it to fill `on`, which has the photograph's shape with its strip of floor; `shown` pixels wide on the page. The
 * yard's lamps hang behind the products at the right; further off a product stands in less light, by `darker`.
 */
export function paint(on: HTMLCanvasElement, each: Dressed, shown: number, darker = 0) {
  const ctx = on.getContext("2d");
  if (!ctx || !each.art || !intact(each)) return;
  const { made, photo, look, turn, next, lit } = each;
  if (made) made.by.draw(on, each.code, made, { ...STILL, turn, next, dusk: [1, darker] }, "wet");
  else if (photo) {
    const full = document.createElement("canvas");
    full.width = PICTURE.width;
    full.height = PICTURE.height + PICTURE.floor;
    drawPrinted(full, photo, look, each.art);
    ctx.clearRect(0, 0, on.width, on.height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(full, 0, 0, on.width, on.height);
  }
  if (lit.by > 0.005) pickOut(ctx, look, lit, turn, shown);
}

/** How much finer than the first drawing its print has to be for the camera to go into it. */
const CLOSE = 2.4;
/** The largest piece of a large picture that is drawn at once, in pixels. */
const PIECE = { width: 1000, height: 720 } as const;

/** A large picture of a product: how many pixels wide all of it would be, and the `cut` that is drawn, in shares. */
export interface Plate {
  on: HTMLCanvasElement;
  across: number;
  cut?: Part;
}

/** Draws the product again as large pictures for the camera to go into. Nothing without WebGL. */
export function* paintClose(
  each: Dressed,
  [layout, ink, name]: readonly [PrintLayout, string, string],
  plates: readonly Plate[],
): Stretch {
  const { made, look, code } = each;
  if (!made) return;
  const { by } = made;
  const { flat } = artworkOf(look, layout, ink, name, CLOSE);
  yield;
  const close = { ...made, art: by.texture(flat, look.shape === "CUP") };
  flat.width = 0;
  try {
    for (const { on, across, cut } of plates) {
      on.width = Math.round(across * (cut?.width ?? 1));
      on.height = Math.round(across * TALL * (cut?.height ?? 1));
      const pose = { ...STILL, turn: 0, dusk: [1, 0], near: Boolean(cut) } as const;
      if (cut) yield by.ready("WET", "NEAR");
      for (let y = 0; y < on.height; y += PIECE.height)
        for (let x = 0; x < on.width; x += PIECE.width) {
          yield;
          const width = Math.min(PIECE.width, on.width - x);
          const height = Math.min(PIECE.height, on.height - y);
          by.draw(on, code, close, pose, "wet", { x, y, width, height }, cut);
        }
    }
  } finally {
    by.free(close.art);
  }
}
