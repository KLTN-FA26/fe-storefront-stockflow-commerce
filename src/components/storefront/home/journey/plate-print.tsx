"use client";

import { useEffect, useRef } from "react";

import { printBand } from "./cup-composite";
import css from "./journey.module.css";
import { BEYOND } from "./layout";

/**
 * The visitor's print on the blanks off the die cutter: carried onto the edges measured on their photograph and
 * multiplied in, so the picture's own light, grain and focus stay on the ink. The page shows the print over its picture
 * (`PlatePrint`); the film has it baked into the picture (`printPlate`), so it travels with it.
 */

export const PLATE_WIDTH = 2240;
export const PLATE_HEIGHT = 1260;

type Point = readonly [number, number];
/** An arc by its left end, its middle and its right end. */
type Arc = readonly [Point, Point, Point];
type Ctx = CanvasRenderingContext2D;

let layer: HTMLCanvasElement | null = null;

/** A clear sheet of the plate's size to build one print on before it goes on the picture. */
function sheet(): { on: Ctx; canvas: HTMLCanvasElement } {
  layer ??= document.createElement("canvas");
  layer.width = PLATE_WIDTH;
  layer.height = PLATE_HEIGHT;
  return { on: layer.getContext("2d")!, canvas: layer };
}

/** Lays `art` on that sheet in small cells, each carried to where `at` puts it (both 0 to 1), then on the picture. */
function lay(
  ctx: Ctx,
  art: HTMLCanvasElement,
  at: (u: number, v: number) => Point,
  { columns = 48, rows = 24, blur = 0, strength = 1 },
) {
  const { on, canvas } = sheet();
  const sw = art.width / columns;
  const sh = art.height / rows;
  on.imageSmoothingQuality = "high";
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const origin = at(column / columns, row / rows);
      const across = at((column + 1) / columns, row / rows);
      const down = at(column / columns, (row + 1) / rows);
      on.setTransform(
        (across[0] - origin[0]) / sw,
        (across[1] - origin[1]) / sw,
        (down[0] - origin[0]) / sh,
        (down[1] - origin[1]) / sh,
        origin[0],
        origin[1],
      );
      on.drawImage(art, column * sw, row * sh, sw + 6, sh + 6, 0, 0, sw + 6, sh + 6);
    }
  }
  on.setTransform(1, 0, 0, 1, 0, 0);
  put(ctx, canvas, blur, strength);
}

function put(ctx: Ctx, canvas: HTMLCanvasElement, blur: number, strength: number) {
  ctx.globalAlpha = strength;
  if (blur) ctx.filter = `blur(${blur}px)`;
  ctx.drawImage(canvas, 0, 0);
  ctx.filter = "none";
  ctx.globalAlpha = 1;
}

/** S3: the top sheet of each stack, its outer and its inner edge, in the plate's own pixels; the back ones first. */
const BLANKS: readonly { outer: Arc; inner: Arc; blur: number }[] = [
  {
    outer: [[583, 301], [960, 251], [1381, 337]],
    inner: [[673, 406], [925, 379], [1183, 434]],
    blur: 1.5,
  },
  {
    outer: [[85, 522], [562, 412], [1055, 514]],
    inner: [[210, 643], [530, 590], [849, 646]],
    blur: 0.9,
  },
  {
    outer: [[1233, 464], [1700, 402], [2190, 551]],
    inner: [[1369, 597], [1665, 569], [1990, 669]],
    blur: 0.9,
  },
  {
    outer: [[636, 768], [1255, 632], [1906, 842]],
    inner: [[809, 967], [1235, 894], [1684, 1013]],
    blur: 0.4,
  },
]; // prettier-ignore

/** The point a share `u` of the way along an arc. */
const on = ([from, middle, to]: Arc, u: number): Point => {
  const [a, b, c] = [(1 - u) * (1 - 2 * u), 4 * u * (1 - u), u * (2 * u - 1)];
  return [a * from[0] + b * middle[0] + c * to[0], a * from[1] + b * middle[1] + c * to[1]];
};

/** Lays the print on every blank, light areas clear, on a canvas of the plate's size. */
function printBlanks(ctx: Ctx, ink: string, name: string) {
  for (const { outer, inner, blur } of BLANKS) {
    // A little inside the cut, where print ends.
    const at = (u: number, v: number): Point => {
      const along = 0.015 + u * 0.97;
      const down = 0.045 + v * 0.93;
      const [[x0, y0], [x1, y1]] = [on(outer, along), on(inner, along)];
      return [x0 + (x1 - x0) * down, y0 + (y1 - y0) * down];
    };
    lay(ctx, printBand(ink, name), at, { columns: 96, rows: 12, blur, strength: 0.92 });
  }
}

/** The extended photograph (scripts/extend-blanks.py) with its print in it, as one picture. */
export function printPlate(
  canvas: HTMLCanvasElement,
  photo: ImageBitmap,
  ink: string,
  name: string,
) {
  canvas.width = photo.width;
  canvas.height = photo.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(photo, 0, 0);
  if (!ink) return;
  const scale = photo.width / (PLATE_WIDTH * (1 + BEYOND.left));
  ctx.setTransform(scale, 0, 0, scale, BEYOND.left * PLATE_WIDTH * scale, 0);
  ctx.globalCompositeOperation = "multiply";
  printBlanks(ctx, ink, name);
}

/** The print alone, over its photograph in the page. */
export function PlatePrint({ ink, name }: { ink: string; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !ink) return;
    ctx.clearRect(0, 0, PLATE_WIDTH, PLATE_HEIGHT);
    printBlanks(ctx, ink, name);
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
