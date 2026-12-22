"use client";

import { useEffect, useRef } from "react";
import { PRINT_ZONES } from "../data/landing-assets";
import { bendBand, printBand, type CupWall } from "./cup-composite";
import { drawFlatPiece } from "./flat-template";
import css from "./journey.module.css";

const WIDTH = 1672;
const HEIGHT = 941;
const COLUMNS = 28;
const ROWS = 12;

let piece: HTMLCanvasElement | null = null;
let layer: HTMLCanvasElement | null = null;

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

/** A cup photographed in a plate: its wall, how far round its band is turned, and how soft the lens has it. */
export interface PlateCup {
  wall: CupWall;
  turn: number;
  blur: number;
}

/** P7: the sample cup standing beside the proof, seen from a little above. */
export const PROOF_CUPS: readonly PlateCup[] = [
  {
    wall: {
      centre: 0.7755,
      top: 0.262,
      bottom: 0.556,
      halfTop: 0.0932,
      halfBottom: 0.0665,
      bow: 0.04,
    },
    turn: 0.04,
    blur: 0.5,
  },
];

/** P6: the cups on the forming turret, left to right. Printed flat before they were formed, they arrive printed. */
export const PRESS_CUPS: readonly PlateCup[] = [
  {
    wall: {
      centre: 0.1286,
      top: 0.392,
      bottom: 0.572,
      halfTop: 0.0437,
      halfBottom: 0.0368,
      bow: 0.006,
    },
    turn: -0.17,
    blur: 2.6,
  },
  {
    wall: {
      centre: 0.2512,
      top: 0.402,
      bottom: 0.598,
      halfTop: 0.0545,
      halfBottom: 0.0404,
      bow: 0.007,
    },
    turn: 0.09,
    blur: 1.3,
  },
  {
    wall: {
      centre: 0.4172,
      top: 0.402,
      bottom: 0.622,
      halfTop: 0.0578,
      halfBottom: 0.0428,
      bow: 0.008,
    },
    turn: -0.05,
    blur: 0.6,
  },
  {
    wall: {
      centre: 0.5446,
      top: 0.392,
      bottom: 0.568,
      halfTop: 0.0472,
      halfBottom: 0.0358,
      bow: 0.006,
    },
    turn: 0.2,
    blur: 1,
  },
];

/**
 * The visitor's print on cups that are part of a photograph: the band bent round each cup's wall and multiplied
 * into the picture, so the picture's own light, shadow and focus stay on the ink.
 */
export function PlatePrint({
  cups,
  ink,
  name,
  then = false,
}: {
  cups: readonly PlateCup[];
  ink: string;
  name: string;
  /** Belongs to the stage's second picture and comes in with it. */
  then?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !ink) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    const art = printBand(ink, name);
    // Each cup is bent on a layer of its own, then laid on once, as soft as the lens has that cup.
    layer ??= document.createElement("canvas");
    layer.width = WIDTH;
    layer.height = HEIGHT;
    const on = layer.getContext("2d");
    if (!on) return;
    for (const cup of cups) {
      on.clearRect(0, 0, WIDTH, HEIGHT);
      bendBand(on, art, cup.wall, WIDTH, HEIGHT, cup.turn);
      ctx.filter = `blur(${cup.blur}px)`;
      ctx.drawImage(layer, 0, 0);
    }
    ctx.filter = "none";
  }, [cups, ink, name]);
  return (
    <canvas
      ref={canvas}
      aria-hidden
      width={WIDTH}
      height={HEIGHT}
      className={css.proof}
      {...(then ? { "data-plate-then": "" } : {})}
    />
  );
}
