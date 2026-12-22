import { PRINT_ZONES } from "../data/landing-assets";
import { printBand } from "./cup-composite";

/** The stored size of the cup's flat print area, when the print configuration answered. */
export interface FlatArea {
  widthMm: number;
  heightMm: number;
}

/*
 * A tapered wall unrolls into a slice of a ring. Two drawings of that slice live here: the piece as the proof sheet
 * shows it (level, on a canvas of its own), and the band coming off the journey's cup - pulled past the cup's right
 * edge and laid flat beside it, in the cup picture's own pixels, so what leaves the wall is what arrives on the piece.
 */

// ---- the level piece of the proof sheet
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

// ---- the band coming off the journey's cup
/** The cup picture's own size, the space every figure below is in. */
const CUP = { width: 800, height: 1000 } as const;
/** How far the unrolled piece reaches, in the cup picture's widths and heights; the canvas covers that. */
export const UNROLL_REACH = { width: 3.2, height: 1 } as const;
/** Canvas pixels per pixel of the cup picture. */
const DETAIL = 0.625;

const zone = PRINT_ZONES.cup;
const RIM = { x: (zone.centre + zone.halfTop) * CUP.width, y: zone.top * CUP.height };
const FOOT = { x: (zone.centre + zone.halfBottom) * CUP.width, y: zone.bottom * CUP.height };
/** The band's height along the wall, and how far the wall leans out of upright. */
const SLANT = Math.hypot(RIM.x - FOOT.x, FOOT.y - RIM.y);
const LEAN = Math.atan2(RIM.x - FOOT.x, FOOT.y - RIM.y);
/** The whole band laid flat: the angle it opens, its two radii, and the point both are measured from. */
const OPENS = (2 * Math.PI * (zone.halfTop - zone.halfBottom) * CUP.width) / SLANT;
const OUTER = (2 * Math.PI * zone.halfTop * CUP.width) / OPENS;
const INNER_RADIUS = OUTER - SLANT;
const APEX = { x: RIM.x - OUTER * Math.sin(LEAN), y: RIM.y + OUTER * Math.cos(LEAN) };
/** The middle of the edge the band leaves the cup by. */
const HINGE = { x: (RIM.x + FOOT.x) / 2, y: (RIM.y + FOOT.y) / 2 };
/** Where the piece comes to rest once it is level: a little clear of the cup, a little lower. */
const REST = { x: 185, y: 70 };

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * Draws the part of the band that has left the cup. `fed` (0 to 1) is how much of it is out: it leaves along the
 * cup's right edge, where the wall's own roll carries it, and as more comes out the piece levels and stands clear -
 * the ring slice a print file is drawn on. The cup itself is drawn by `drawCupComposite` with the same `fed`.
 */
export function drawUnrolled(canvas: HTMLCanvasElement, ink: string, text: string, fed: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const width = Math.round(CUP.width * UNROLL_REACH.width * DETAIL);
  const height = Math.round(CUP.height * UNROLL_REACH.height * DETAIL);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (!ink || fed <= 0.004) return;
  const art = printBand(ink, text);
  const out = Math.min(1, fed);
  const level = smooth(0.1, 0.78, out);
  const turn = level * (LEAN + (out * OPENS) / 2);

  ctx.setTransform(DETAIL, 0, 0, DETAIL, 0, 0);
  ctx.translate(HINGE.x + REST.x * level, HINGE.y + REST.y * level);
  ctx.rotate(-turn);
  ctx.translate(-HINGE.x, -HINGE.y);

  // The paper under the ink, so no gap shows between strips.
  ring(ctx, APEX.x, APEX.y, INNER_RADIUS, OUTER, LEAN, LEAN + out * OPENS);
  ctx.fillStyle = "#f6f4ee";
  ctx.fill();
  ctx.save();
  ctx.clip();
  const strips = Math.max(8, Math.ceil(200 * out));
  const step = (out * OPENS) / strips;
  const wide = OUTER * step + 1.5;
  for (let i = 0; i < strips; i += 1) {
    // The strip nearest the cup left it last: it shows the artwork that was just at the cup's edge.
    const along = (((0.5 - out + ((i + 0.5) / strips) * out) % 1) + 1) % 1;
    const sx = Math.min(art.width - 2, along * art.width);
    ctx.save();
    ctx.translate(APEX.x, APEX.y);
    ctx.rotate(LEAN + (i + 0.5) * step);
    ctx.drawImage(
      art,
      sx,
      0,
      Math.max(1, Math.min((out / strips) * art.width, art.width - sx)),
      art.height,
      -wide / 2,
      -OUTER,
      wide,
      SLANT,
    );
    ctx.restore();
  }
  // Light: the paper still curls away where it leaves the wall, and lies in the desk lamp's falloff.
  ctx.save();
  ctx.translate(APEX.x, APEX.y);
  ctx.rotate(LEAN);
  const curl = ctx.createLinearGradient(0, 0, 170, 0);
  curl.addColorStop(0, `rgba(0,0,0,${0.5 * (1 - level * 0.8)})`);
  curl.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = curl;
  ctx.fillRect(-10, -OUTER - 20, 200, SLANT + 40);
  ctx.restore();
  const fall = ctx.createLinearGradient(0, RIM.y, 0, FOOT.y + 200);
  fall.addColorStop(0, "rgba(255,244,224,0.05)");
  fall.addColorStop(1, "rgba(10,8,4,0.2)");
  ctx.fillStyle = fall;
  ctx.fillRect(-400, -400, CUP.width * 4, CUP.height + 1200);
  ctx.restore();

  // The cut edge; and, once the whole piece is out, the safe area a little inside it.
  ring(ctx, APEX.x, APEX.y, INNER_RADIUS, OUTER, LEAN, LEAN + out * OPENS);
  ctx.strokeStyle = "rgba(0,0,0,0.22)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const settled = smooth(0.9, 1, out);
  if (settled > 0) {
    ctx.strokeStyle = `rgba(0,0,0,${0.36 * settled})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 9]);
    ring(
      ctx,
      APEX.x,
      APEX.y,
      INNER_RADIUS + 18,
      OUTER - 18,
      LEAN + 18 / OUTER,
      LEAN + OPENS - 18 / OUTER,
    );
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
