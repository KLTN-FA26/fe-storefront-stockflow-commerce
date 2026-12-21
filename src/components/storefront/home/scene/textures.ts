import { CanvasTexture, LinearFilter, SRGBColorSpace } from "three";

import { MATERIALS } from "./palette";

const FONT = "system-ui, 'Segoe UI', sans-serif";
const MONO = "ui-monospace, 'Cascadia Mono', Consolas, monospace";

function canvasOf(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas is not available");
  return [canvas, ctx];
}

function textureOf(canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

/** A soft round or square patch that fades to nothing: the contact shadows and the floor's light. */
export function softPatch(colour: "black" | "white", square = false): CanvasTexture {
  const size = 256;
  const [canvas, ctx] = canvasOf(size, size);
  if (square) {
    // A blurred rectangle: the shadow of a box.
    ctx.filter = "blur(22px)";
    ctx.fillStyle = colour;
    ctx.fillRect(48, 48, size - 96, size - 96);
  } else {
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    const rgb = colour === "black" ? "0,0,0" : "255,255,255";
    gradient.addColorStop(0, `rgba(${rgb},1)`);
    gradient.addColorStop(0.45, `rgba(${rgb},0.45)`);
    gradient.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }
  return textureOf(canvas);
}

/**
 * A stand-in sheet for the quote (D1) or the contract (D2) until the captures of the system's real PDFs are
 * supplied: a title and ruled rows, no figures, no names. The same drawing is the paper on the document desk.
 */
export function drawDocumentSheet(
  canvas: HTMLCanvasElement,
  kind: "quote" | "contract" | "delivery" | "invoice",
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  const u = w / 100;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = MATERIALS.documentInk;
  ctx.fillRect(10 * u, 9 * u, 16 * u, 3 * u);
  ctx.fillStyle = MATERIALS.documentRule;
  ctx.fillRect(10 * u, 14 * u, 30 * u, 1.2 * u);
  ctx.fillRect(66 * u, 9 * u, 24 * u, 1.2 * u);
  ctx.fillRect(72 * u, 12 * u, 18 * u, 1.2 * u);

  const titles = {
    quote: "BÁO GIÁ",
    contract: "HỢP ĐỒNG",
    delivery: "PHIẾU GIAO HÀNG",
    invoice: "HOÁ ĐƠN ĐIỆN TỬ",
  };
  ctx.fillStyle = MATERIALS.documentInk;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${Math.round(5.6 * u)}px ${FONT}`;
  ctx.fillText(titles[kind], w / 2, 27 * u);

  ctx.fillStyle = MATERIALS.documentRule;
  if (kind === "contract") {
    // Paragraphs of clauses, then the QR square and two signature lines.
    let y = 38 * u;
    for (let clause = 0; clause < 4; clause += 1) {
      ctx.fillStyle = MATERIALS.documentInk;
      ctx.fillRect(10 * u, y, 18 * u, 1.5 * u);
      ctx.fillStyle = MATERIALS.documentRule;
      for (let line = 0; line < 3; line += 1) {
        ctx.fillRect(10 * u, y + (4 + line * 3.4) * u, (line === 2 ? 52 : 80) * u, 1.2 * u);
      }
      y += 18 * u;
    }
    ctx.fillStyle = MATERIALS.documentFill;
    ctx.fillRect(10 * u, 114 * u, 18 * u, 18 * u);
    ctx.fillStyle = MATERIALS.documentInk;
    for (const [x, yy] of [
      [11.5, 115.5],
      [22, 115.5],
      [11.5, 126],
    ] as const)
      ctx.fillRect(x * u, yy * u, 4.5 * u, 4.5 * u);
    ctx.fillStyle = MATERIALS.documentRule;
    ctx.fillRect(40 * u, 130 * u, 20 * u, 1.2 * u);
    ctx.fillRect(68 * u, 130 * u, 20 * u, 1.2 * u);
  } else {
    // A header block, then a ruled table.
    for (let line = 0; line < 3; line += 1)
      ctx.fillRect(10 * u, (36 + line * 3.6) * u, (line === 2 ? 34 : 46) * u, 1.2 * u);
    const top = 52 * u;
    const rows = kind === "delivery" ? 6 : 5;
    ctx.fillStyle = MATERIALS.documentFill;
    ctx.fillRect(10 * u, top, 80 * u, 6 * u);
    ctx.fillStyle = MATERIALS.documentRule;
    for (let row = 0; row <= rows; row += 1)
      ctx.fillRect(10 * u, top + (6 + row * 8) * u, 80 * u, 0.5 * u);
    for (let row = 0; row < rows; row += 1) {
      const y = top + (9 + row * 8) * u;
      ctx.fillRect(12 * u, y, 30 * u, 1.4 * u);
      ctx.fillRect(52 * u, y, 8 * u, 1.4 * u);
      ctx.fillRect(66 * u, y, 8 * u, 1.4 * u);
      ctx.fillRect(79 * u, y, 9 * u, 1.4 * u);
    }
    const foot = top + (12 + rows * 8) * u;
    ctx.fillRect(60 * u, foot, 30 * u, 1.2 * u);
    ctx.fillStyle = MATERIALS.documentInk;
    ctx.fillRect(60 * u, foot + 4 * u, 30 * u, 1.8 * u);
    if (kind === "invoice") {
      ctx.fillStyle = MATERIALS.documentFill;
      ctx.fillRect(10 * u, 118 * u, 14 * u, 14 * u);
    }
  }
}

export function documentTexture(kind: "quote" | "contract"): CanvasTexture {
  const [canvas] = canvasOf(620, 877);
  drawDocumentSheet(canvas, kind);
  return textureOf(canvas);
}

/** The "signed" stamp on the contract. */
export function stampTexture(): CanvasTexture {
  const [canvas, ctx] = canvasOf(320, 140);
  ctx.strokeStyle = MATERIALS.stamp;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 300, 120);
  ctx.fillStyle = MATERIALS.stamp;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 72px ${FONT}`;
  ctx.fillText("ĐÃ KÝ", 160, 74);
  return textureOf(canvas);
}

/** The illustrative carton code printed on every label of the pallet. */
export const CARTON_CODE = "LPN-000128";

/** The carton's label: a barcode, the illustrative carton code and the shop's name the visitor typed. */
export function drawCartonLabel(canvas: HTMLCanvasElement, shopName: string): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  ctx.fillStyle = MATERIALS.label;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = MATERIALS.labelInk;
  // Bars of uneven width: a barcode's look, encoding nothing.
  let x = w * 0.07;
  for (let bar = 0; x < w * 0.93; bar += 1) {
    const width = ((bar * 7) % 4) + 2;
    if (bar % 2 === 0) ctx.fillRect(x, h * 0.1, width, h * 0.3);
    x += width;
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `600 ${Math.round(h * 0.13)}px ${MONO}`;
  ctx.fillText(CARTON_CODE, w * 0.07, h * 0.58);
  let size = h * 0.2;
  ctx.font = `800 ${Math.round(size)}px ${FONT}`;
  const room = w * 0.86;
  const measured = ctx.measureText(shopName).width;
  if (measured > room) {
    size *= room / measured;
    ctx.font = `800 ${Math.round(size)}px ${FONT}`;
  }
  ctx.fillText(shopName, w * 0.07, h * 0.86);
}

export function canvasTexture(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; texture: CanvasTexture } {
  const [canvas] = canvasOf(width, height);
  return { canvas, texture: textureOf(canvas) };
}
