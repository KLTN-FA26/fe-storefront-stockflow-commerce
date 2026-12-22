import { bendBand, printBand, type CupWall } from "./cup-composite";

export const PLATE_WIDTH = 1672;
export const PLATE_HEIGHT = 941;

let layer: HTMLCanvasElement | null = null;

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

/** Lays the visitor's print on a clear canvas the size of the photograph, where the photograph has its cups. */
export function layPrint(
  ctx: CanvasRenderingContext2D,
  cups: readonly PlateCup[],
  ink: string,
  name: string,
): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, PLATE_WIDTH, PLATE_HEIGHT);
  if (!ink) return;
  const art = printBand(ink, name);
  // Each cup is bent on a layer of its own, then laid on once, as soft as the lens has that cup.
  layer ??= document.createElement("canvas");
  layer.width = PLATE_WIDTH;
  layer.height = PLATE_HEIGHT;
  const on = layer.getContext("2d");
  if (!on) return;
  for (const cup of cups) {
    on.clearRect(0, 0, PLATE_WIDTH, PLATE_HEIGHT);
    bendBand(on, art, cup.wall, PLATE_WIDTH, PLATE_HEIGHT, cup.turn);
    ctx.filter = `blur(${cup.blur}px)`;
    ctx.drawImage(layer, 0, 0);
  }
  ctx.filter = "none";
}
