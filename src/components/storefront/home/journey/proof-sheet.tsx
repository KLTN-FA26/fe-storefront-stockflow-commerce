"use client";

import { useEffect, useRef } from "react";
import { PRINT_ZONES } from "../data/landing-assets";
import { drawFlatPiece } from "./flat-template";
import css from "./journey.module.css";
import {
  layPrint,
  PLATE_HEIGHT as HEIGHT,
  PLATE_WIDTH as WIDTH,
  type PlateCup,
} from "./plate-print";

const COLUMNS = 28;
const ROWS = 12;

let piece: HTMLCanvasElement | null = null;

/**
 * The visitor's print pulled as a proof: the flat piece laid on the photographed proof sheet, between its colour
 * bars and register marks. The sheet lies in perspective, so the piece is laid on in small cells, each carried to
 * its place between the four corners measured on the photograph, then multiplied into the paper.
 */
export function ProofSheet({ ink, name }: { ink: string; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !ink) return;
    piece ??= document.createElement("canvas");
    drawFlatPiece(piece, ink, name);
    const [tl, tr, br, bl] = PRINT_ZONES.proof.map(
      ([x, y]) => [x * WIDTH, y * HEIGHT] as const,
    ) as [
      readonly [number, number],
      readonly [number, number],
      readonly [number, number],
      readonly [number, number],
    ];
    // The square seen in perspective, not stretched between its corners: the camera's leg here lays the same piece
    // down as a sheet in space (band-stage.ts), and the two have to be one.
    const [ax, ay] = [tr[0] - br[0], tr[1] - br[1]];
    const [bx, by] = [bl[0] - br[0], bl[1] - br[1]];
    const [cx, cy] = [tl[0] - tr[0] + br[0] - bl[0], tl[1] - tr[1] + br[1] - bl[1]];
    const det = ax * by - ay * bx;
    const g = (cx * by - cy * bx) / det;
    const h = (ax * cy - ay * cx) / det;
    const at = (u: number, v: number) => {
      const deep = 1 + g * u + h * v;
      return [
        (tl[0] + (tr[0] * (1 + g) - tl[0]) * u + (bl[0] * (1 + h) - tl[0]) * v) / deep,
        (tl[1] + (tr[1] * (1 + g) - tl[1]) * u + (bl[1] * (1 + h) - tl[1]) * v) / deep,
      ] as const;
    };
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    const sw = piece.width / COLUMNS;
    const sh = piece.height / ROWS;
    for (let row = 0; row < ROWS; row += 1) {
      for (let column = 0; column < COLUMNS; column += 1) {
        const origin = at(column / COLUMNS, row / ROWS);
        const across = at((column + 1) / COLUMNS, row / ROWS);
        const down = at(column / COLUMNS, (row + 1) / ROWS);
        ctx.setTransform(
          (across[0] - origin[0]) / sw,
          (across[1] - origin[1]) / sw,
          (down[0] - origin[0]) / sh,
          (down[1] - origin[1]) / sh,
          origin[0],
          origin[1],
        );
        ctx.drawImage(piece, column * sw, row * sh, sw + 1, sh + 1, 0, 0, sw + 1, sh + 1);
      }
    }
  }, [ink, name]);
  return (
    <canvas
      ref={canvas}
      data-proof
      aria-hidden
      width={WIDTH}
      height={HEIGHT}
      className={css.proof}
    />
  );
}

/**
 * The visitor's print on cups that are part of a photograph: the band bent round each cup's wall and multiplied
 * into the picture, so the picture's own light, shadow and focus stay on the ink.
 */
export function PlatePrint({
  cups,
  ink,
  name,
}: {
  cups: readonly PlateCup[];
  ink: string;
  name: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !ink) return;
    layPrint(ctx, cups, ink, name);
  }, [cups, ink, name]);
  return <canvas ref={canvas} aria-hidden width={WIDTH} height={HEIGHT} className={css.proof} />;
}
