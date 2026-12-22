"use client";

import { useEffect, useRef } from "react";
import { PRINT_ZONES } from "../data/landing-assets";
import { drawFlatPiece } from "./flat-template";
import css from "./journey.module.css";

const WIDTH = 1672;
const HEIGHT = 941;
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
    drawFlatPiece(piece, ink, name, null);
    const [tl, tr, br, bl] = PRINT_ZONES.proof.map(
      ([x, y]) => [x * WIDTH, y * HEIGHT] as const,
    ) as [
      readonly [number, number],
      readonly [number, number],
      readonly [number, number],
      readonly [number, number],
    ];
    const at = (u: number, v: number) => {
      const top = [tl[0] + (tr[0] - tl[0]) * u, tl[1] + (tr[1] - tl[1]) * u] as const;
      const low = [bl[0] + (br[0] - bl[0]) * u, bl[1] + (br[1] - bl[1]) * u] as const;
      return [top[0] + (low[0] - top[0]) * v, top[1] + (low[1] - top[1]) * v] as const;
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
