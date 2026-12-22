import { printBand } from "./cup-composite";

/** The stored size of the cup's flat print area, when the print configuration answered. */
export interface FlatArea {
  widthMm: number;
  heightMm: number;
}

/* A tapered wall unrolls into a slice of a ring: the piece as the proof sheet shows it, level, on a canvas of its own. */

const WIDTH = 1200;
const HEIGHT = 486;
const HALF_ANGLE = 0.36;
const INNER = 0.74;
const STRIPS = 160;

function ring(
  ctx: CanvasRenderingContext2D,
  cx: number,
  apex: number,
  r1: number,
  r2: number,
  from: number,
  to: number,
) {
  ctx.beginPath();
  ctx.arc(cx, apex, r2, -Math.PI / 2 + from, -Math.PI / 2 + to);
  ctx.arc(cx, apex, r1, -Math.PI / 2 + to, -Math.PI / 2 + from, true);
  ctx.closePath();
}

/** Draws the flat piece into `canvas`, on a clear ground. */
export function drawFlatPiece(canvas: HTMLCanvasElement, ink: string, text: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx || !ink) return;
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const art = printBand(ink, text);
  // The piece fills the width; its outer arc tops out a little under the canvas edge.
  const r2 = (WIDTH * 0.42) / Math.sin(HALF_ANGLE);
  const r1 = r2 * INNER;
  const cx = WIDTH * 0.47;
  const apex = 26 + r2;
  const step = (HALF_ANGLE * 2) / STRIPS;
  ctx.save();
  ring(ctx, cx, apex, r1, r2, -HALF_ANGLE, HALF_ANGLE);
  ctx.clip();
  for (let i = 0; i < STRIPS; i += 1) {
    const wide = r2 * step + 1.5;
    ctx.save();
    ctx.translate(cx, apex);
    ctx.rotate(-HALF_ANGLE + (i + 0.5) * step);
    ctx.drawImage(
      art,
      (i / STRIPS) * art.width,
      0,
      art.width / STRIPS,
      art.height,
      -wide / 2,
      -r2,
      wide,
      r2 - r1,
    );
    ctx.restore();
  }
  ctx.restore();
  // The safe area, a little inside the cut edge, belongs to the piece.
  ctx.strokeStyle = "rgba(0,0,0,0.38)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([9, 7]);
  ring(ctx, cx, apex, r1 + 12, r2 - 12, -HALF_ANGLE + 12 / r2, HALF_ANGLE - 12 / r2);
  ctx.stroke();
  ctx.setLineDash([]);
}
