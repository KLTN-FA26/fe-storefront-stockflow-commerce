import * as THREE from "three";

import { BOX_HEIGHT, BOX_LENGTH } from "./measures";

/**
 * What is on the side of the cargo box that the lens sees: the seams of its panels with their rivets and, over them, the
 * shop's mark and a stripe in the visitor's ink. One picture as large as that side; the paint's shader lays it on.
 */
export interface Lettering {
  logo: ImageBitmap | null;
  wordmark: { primary: string; accent: string };
  fontFamily: string;
}

const WIDTH = 2048;
const HEIGHT = Math.round((WIDTH * BOX_HEIGHT) / BOX_LENGTH);
/** Dots to a metre. */
const FINE = WIDTH / BOX_LENGTH;
/** The box's panels, and how far apart the rivets sit on their seams. */
const PANELS = 4;
const RIVETS = 0.13;
/** The mark was drawn on a sheet so wide, laid over so much of the side, in its middle. */
const SHEET = { width: 2048, height: 768, takes: 0.9 };

function drawSeams(ctx: CanvasRenderingContext2D) {
  const [half, top, bottom] = [0.017 * FINE, 0.08 * FINE, HEIGHT - 0.12 * FINE];
  for (let panel = 1; panel < PANELS; panel += 1) {
    const x = (WIDTH * panel) / PANELS;
    ctx.fillStyle = "rgb(64 60 56 / 0.42)";
    ctx.fillRect(x - half, top, half * 2, bottom - top);
    ctx.fillStyle = "rgb(20 18 16 / 0.6)";
    ctx.fillRect(x + half - 2, top, 2, bottom - top);
    for (let y = top + 0.05 * FINE; y < bottom; y += RIVETS * FINE)
      for (const aside of [-0.011, 0.013]) {
        ctx.beginPath();
        ctx.arc(x + aside * FINE, y, 0.008 * FINE, 0, Math.PI * 2);
        ctx.fill();
      }
  }
}

export function mountLivery({ logo, wordmark, fontFamily }: Lettering, sharp: number) {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width: WIDTH, height: HEIGHT });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = sharp;
  let painted: string | null = null;
  return {
    texture,
    /** False when that ink is on it already. */
    paint(ink: string) {
      const ctx = canvas.getContext("2d");
      if (!ctx || ink === painted) return false;
      painted = ink;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      drawSeams(ctx);
      const { width, height, takes } = SHEET;
      const scale = (WIDTH * takes) / width;
      ctx.setTransform(
        scale,
        0,
        0,
        scale,
        (WIDTH * (1 - takes)) / 2,
        (HEIGHT - height * scale) / 2,
      );
      ctx.fillStyle = ink || "#0f8f86";
      ctx.fillRect(0, 590, width, 78);
      if (logo) ctx.drawImage(logo, 90, 80, 440, 440);
      ctx.font = `800 190px ${fontFamily}`;
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#16294a";
      ctx.fillText(wordmark.primary, 600, 305);
      const wide = ctx.measureText(wordmark.primary).width;
      ctx.fillStyle = "#0f8f86";
      ctx.fillText(wordmark.accent, 600 + wide, 305);
      texture.needsUpdate = true;
      return true;
    },
  };
}
