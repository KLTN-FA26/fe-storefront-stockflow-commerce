"use client";

import { useEffect, useRef } from "react";

import { printBand } from "./cup-composite";
import css from "./journey.module.css";

/**
 * The visitor's print on the blanks off the die cutter: carried onto the corners measured on their photograph and
 * multiplied in, so the picture's own light, grain and focus stay on the ink. The page shows the print over its picture
 * (`PlatePrint`); the film has it baked into the picture (`printPlate`), so it travels with it.
 */

export const PLATE_WIDTH = 2240;
export const PLATE_HEIGHT = 1260;

type Point = readonly [number, number];
type Corners = readonly Point[];
type Ctx = CanvasRenderingContext2D;

let layer: HTMLCanvasElement | null = null;

/** The plane seen in perspective that carries four points to four others (the second in shares of the plate). */
function carry(from: Corners, to: Corners): (x: number, y: number) => Point {
  const rows: number[][] = [];
  from.forEach(([x, y], index) => {
    const u = to[index]![0] * PLATE_WIDTH;
    const v = to[index]![1] * PLATE_HEIGHT;
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let column = 0; column < 8; column += 1) {
    let best = column;
    for (let row = column + 1; row < 8; row += 1)
      if (Math.abs(rows[row]![column]!) > Math.abs(rows[best]![column]!)) best = row;
    const pivot = rows[best]!;
    rows[best] = rows[column]!;
    rows[column] = pivot;
    for (let row = 0; row < 8; row += 1) {
      if (row === column) continue;
      const share = rows[row]![column]! / pivot[column]!;
      for (let k = column; k < 9; k += 1) rows[row]![k]! -= share * pivot[k]!;
    }
  }
  const [a, b, c, d, e, f, g, h] = rows.map((row, index) => row[8]! / row[index]!) as [
    number, number, number, number, number, number, number, number,
  ]; // prettier-ignore
  return (x, y) => {
    const deep = g * x + h * y + 1;
    return [(a * x + b * y + c) / deep, (d * x + e * y + f) / deep];
  };
}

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
      on.drawImage(art, column * sw, row * sh, sw + 1, sh + 1, 0, 0, sw + 1, sh + 1);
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

const px = (x: number, y: number): Point => [x / 1672, y / 941];
/** The slice of a ring a cup's wall is cut as, read off the stacks: half the angle it opens, and its inner radius. */
const FAN = { half: 0.5, inner: 0.8 } as const;
const ring = (u: number, v: number): Point => {
  const turn = (u - 0.5) * 2 * FAN.half;
  const r = 1 - v * (1 - FAN.inner);
  return [r * Math.sin(turn), -r * Math.cos(turn)];
};
/** S3: the top sheet of each stack - its corners, clockwise from the outer left; the back ones first. */
const BLANKS: readonly { corners: Corners; blur: number }[] = [
  { corners: [px(435, 223.3), px(1031.7, 249.2), px(883.3, 324.2), px(502.5, 303.3)], blur: 1.5 },
  { corners: [px(63.3, 390), px(787.5, 383.3), px(633.3, 482.5), px(156.7, 480)], blur: 0.9 },
  { corners: [px(920.8, 346.7), px(1635, 411.7), px(1485.8, 500), px(1021.7, 445.8)], blur: 0.9 },
  { corners: [px(474.7, 573.3), px(1422.7, 628.7), px(1256.7, 756.7), px(604.7, 722)], blur: 0.4 },
];

/** Lays the print on every blank, light areas clear, on a canvas of the plate's size. */
function printBlanks(ctx: Ctx, ink: string, name: string) {
  const corner: Corners = [ring(0, 0), ring(1, 0), ring(1, 1), ring(0, 1)];
  for (const { corners, blur } of BLANKS) {
    const map = carry(corner, corners);
    // A little inside the cut, where print ends.
    const at = (u: number, v: number) => map(...ring(0.015 + u * 0.97, 0.06 + v * 0.88));
    lay(ctx, printBand(ink, name), at, { columns: 96, rows: 12, blur, strength: 0.92 });
  }
}

/** The photograph with its print in it, as one picture. */
export function printPlate(
  canvas: HTMLCanvasElement,
  photo: CanvasImageSource,
  ink: string,
  name: string,
) {
  canvas.width = PLATE_WIDTH;
  canvas.height = PLATE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(photo, 0, 0, PLATE_WIDTH, PLATE_HEIGHT);
  if (!ink) return;
  ctx.globalCompositeOperation = "multiply";
  printBlanks(ctx, ink, name);
  ctx.globalCompositeOperation = "source-over";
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
