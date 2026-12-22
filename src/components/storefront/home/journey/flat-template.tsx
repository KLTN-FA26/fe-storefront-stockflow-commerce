"use client";

import { useEffect, useRef } from "react";
import { ARTWORK_ASPECT, drawCupArtwork } from "../cup-demo-artwork";
import css from "./journey.module.css";

/** The stored size of the cup's flat print area, when the print configuration answered. */
export interface FlatArea {
  widthMm: number;
  heightMm: number;
}

const WIDTH = 1200;
/** Tall enough for the piece alone; the dimension lines add their own room. */
const HEIGHT = 486;
const HEIGHT_WITH_SIZES = 566;
/** A tapered wall unrolls into a slice of a ring: half its opening angle, and inner over outer radius. */
const HALF_ANGLE = 0.36;
const INNER = 0.74;
const STRIPS = 160;
const LINE = "rgba(255,255,255,0.78)";

const millimetres = (value: number) =>
  `${value.toLocaleString("vi-VN", { maximumFractionDigits: 2 })} mm`;

let band: HTMLCanvasElement | null = null;

function ring(
  ctx: CanvasRenderingContext2D,
  cx: number,
  apex: number,
  r1: number,
  r2: number,
  a: number,
) {
  ctx.beginPath();
  ctx.arc(cx, apex, r2, -Math.PI / 2 - a, -Math.PI / 2 + a);
  ctx.arc(cx, apex, r1, -Math.PI / 2 + a, -Math.PI / 2 - a, true);
  ctx.closePath();
}

/** Draws the flat piece (and, with a stored area, its dimension lines) into `canvas`, on a clear ground. */
export function drawFlatPiece(
  canvas: HTMLCanvasElement,
  ink: string,
  text: string,
  area: FlatArea | null,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx || !ink) return;
  canvas.width = WIDTH;
  canvas.height = area ? HEIGHT_WITH_SIZES : HEIGHT;
  band ??= document.createElement("canvas");
  band.width = 1400;
  band.height = Math.round(1400 / ARTWORK_ASPECT);
  drawCupArtwork(band, ink, text);

  // The piece fills the width; its outer arc tops out a little under the canvas edge.
  const r2 = (WIDTH * 0.42) / Math.sin(HALF_ANGLE);
  const r1 = r2 * INNER;
  const cx = WIDTH * 0.47;
  const top = 26;
  const apex = top + r2;
  const step = (HALF_ANGLE * 2) / STRIPS;
  ctx.save();
  ring(ctx, cx, apex, r1, r2, HALF_ANGLE);
  ctx.clip();
  for (let i = 0; i < STRIPS; i += 1) {
    const angle = -HALF_ANGLE + (i + 0.5) * step;
    const wide = r2 * step + 1.5;
    ctx.save();
    ctx.translate(cx, apex);
    ctx.rotate(angle);
    ctx.drawImage(
      band,
      (i / STRIPS) * band.width,
      0,
      band.width / STRIPS,
      band.height,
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
  ring(ctx, cx, apex, r1 + 12, r2 - 12, HALF_ANGLE - 12 / r2);
  ctx.stroke();
  ctx.setLineDash([]);

  if (!area) return;
  // Dimension lines of the bounding box the system stores, with end ticks.
  const left = cx - r2 * Math.sin(HALF_ANGLE);
  const right = cx + r2 * Math.sin(HALF_ANGLE);
  const bottom = apex - r1 * Math.cos(HALF_ANGLE);
  ctx.strokeStyle = LINE;
  ctx.fillStyle = LINE;
  ctx.lineWidth = 1.5;
  ctx.font = "500 26px system-ui, sans-serif";
  ctx.textBaseline = "middle";
  const y = bottom + 34;
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(right, y);
  ctx.moveTo(left, y - 9);
  ctx.lineTo(left, y + 9);
  ctx.moveTo(right, y - 9);
  ctx.lineTo(right, y + 9);
  const x = right + 30;
  ctx.moveTo(x, top);
  ctx.lineTo(x, bottom);
  ctx.moveTo(x - 9, top);
  ctx.lineTo(x + 9, top);
  ctx.moveTo(x - 9, bottom);
  ctx.lineTo(x + 9, bottom);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillText(millimetres(area.widthMm), cx, y + 28);
  ctx.save();
  ctx.translate(x + 26, (top + bottom) / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillText(millimetres(area.heightMm), 0, 0);
  ctx.restore();
}

/**
 * The cup's print laid flat: the piece the print band becomes when it comes off a tapered wall. Shown, not pointed
 * at - the journey unrolls it from the cup and rolls it back; its name is a caption under it.
 */
export function FlatTemplate({
  ink,
  name,
  area,
}: {
  ink: string;
  name: string;
  area: FlatArea | null;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) drawFlatPiece(canvas.current, ink, name, area);
  }, [ink, name, area]);
  return (
    <figure data-flat className={css.flat}>
      <canvas ref={canvas} width={WIDTH} height={area ? HEIGHT_WITH_SIZES : HEIGHT} aria-hidden />
      <figcaption>Khuôn in trải phẳng</figcaption>
    </figure>
  );
}
