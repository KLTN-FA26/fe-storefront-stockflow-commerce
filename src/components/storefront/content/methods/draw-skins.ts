import { drawDots } from "./dots";
import { drawFilm, drawFlats } from "./films";
import { type Drawing, grain, type Plate, SEEN, type View } from "./ink";
import { PICTURE } from "./orange";

import type { MethodProcess } from "@/content/pages/print-methods";

/** The part of the picture seen near: about the root of the leaf, no higher and no wider than this (methods.module.css). */
const NEAR = { x: 578, y: 200, high: 150, wide: 174 } as const;

type Draw = (plate: Plate, view: View, inks: number) => Drawing;
const drawings: Readonly<Record<MethodProcess, Draw>> = {
  SCREEN: drawFilm,
  DRY_OFFSET: drawFlats,
  OFFSET: (plate, view, inks) => drawDots(plate, view, inks, { pitch: 11, rim: 0 }),
  FLEXO: (plate, view, inks) => drawDots(plate, view, inks, { pitch: 17, rim: 0.09 }),
};

/** What is seen of a canvas in the end; the lens between the two reaches up into the first screen. */
const columnOf = (canvas: HTMLElement) => canvas.parentElement?.parentElement;
const scaleOf = (width: number, height: number) => Math.max(height / NEAR.high, width / NEAR.wide);

/** Lets a picture fade out towards its four edges, over `rim` pixels. */
function soften(ctx: CanvasRenderingContext2D, width: number, height: number, rim: number) {
  ctx.globalCompositeOperation = "destination-out";
  for (const [x, y, w, h, fromX, fromY, toX, toY] of [
    [0, 0, rim, height, 0, 0, rim, 0],
    [width - rim, 0, rim, height, width, 0, width - rim, 0],
    [0, 0, width, rim, 0, 0, 0, rim],
    [0, height - rim, width, rim, 0, height, 0, height - rim],
  ] as const) {
    const fade = ctx.createLinearGradient(fromX, fromY, toX, toY);
    fade.addColorStop(0, "black");
    fade.addColorStop(1, "transparent");
    ctx.fillStyle = fade;
    ctx.fillRect(x, y, w, h);
  }
}

/** Draws the skin of one method, or its first inks, at the size it is shown, and shows it once it is done. */
function* drawSkin(canvas: HTMLCanvasElement): Drawing {
  const code = canvas.dataset.skin as MethodProcess;
  const column = columnOf(canvas);
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.round(canvas.offsetWidth * ratio);
  const height = Math.round(canvas.offsetHeight * ratio);
  // Nobody reads it back: kept in the computer's memory it needs no graphics program of its own.
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!width || !height || !ctx || !column) return;
  const plate = ctx.createImageData(width, height);
  const scale = scaleOf(column.offsetWidth, column.offsetHeight) * ratio;
  const corner = { x: NEAR.x - width / 2 / scale, y: NEAR.y - height / 2 / scale };
  yield* drawings[code](plate, { ...corner, scale }, Number(canvas.dataset.inks ?? SEEN[code]));
  canvas.width = width;
  canvas.height = height;
  ctx.putImageData(plate, 0, 0);
  const rim = (width - column.offsetWidth * ratio) / 2;
  if (rim > 0) soften(ctx, width, height, rim);
  canvas.dataset.drawn = "";
}

const FINISHED = "canvas[data-skin]:not([data-inks])";

/** First what everybody sees, and the camera with it, then what a hand on the picture asks for (skins.tsx). */
export function* drawSkins(band: HTMLElement, signal: AbortSignal): Drawing {
  grain();
  yield;
  for (const canvas of band.querySelectorAll<HTMLCanvasElement>(FINISHED)) yield* drawSkin(canvas);
  aimCamera(band, signal);
  yield;
  for (const canvas of band.querySelectorAll<HTMLCanvasElement>("canvas[data-inks]"))
    yield* drawSkin(canvas);
}

/**
 * Tells every column where on the first screen its orange lies, for the camera to start from (methods.module.css).
 * Between the two screens nothing may jump: there it waits until the page has come to rest.
 */
function aimCamera(band: HTMLElement, signal: AbortSignal) {
  const top = band.getBoundingClientRect().top;
  if (
    band.dataset.camera === undefined &&
    window.scrollY > 0 &&
    top > 0 &&
    top < window.innerHeight
  ) {
    const header = document.querySelector("header")?.offsetHeight ?? 0;
    if (Math.abs(top - header) > 1) {
      window.addEventListener("scrollend", () => aimCamera(band, signal), { once: true, signal });
      return;
    }
  }
  for (const canvas of band.querySelectorAll<HTMLCanvasElement>(FINISHED)) {
    const mark = document.querySelector(`[data-mark="${canvas.dataset.skin}"]`);
    const column = columnOf(canvas);
    if (!mark || !column) continue;
    const [far, near] = [mark.getBoundingClientRect(), column.getBoundingClientRect()];
    const wide = PICTURE.width * scaleOf(near.width, near.height);
    const x = far.left + (far.width * NEAR.x) / PICTURE.width - (near.left + near.width / 2);
    const y = far.top + (far.height * NEAR.y) / PICTURE.height - (near.top + near.height / 2);
    column.style.setProperty("--x", `${x.toFixed(2)}px`);
    column.style.setProperty("--y", `${y.toFixed(2)}px`);
    column.style.setProperty("--s", (far.width / wide).toFixed(5));
  }
  band.dataset.camera = "";
}
