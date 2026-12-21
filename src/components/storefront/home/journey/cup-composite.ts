import { ARTWORK_ASPECT, drawCupArtwork } from "../cup-demo-artwork";
import { PRINT_ZONES } from "../data/landing-assets";

/**
 * The cup with the visitor's print on it, as one flat picture: a photograph of a blank cup (or, until one is
 * supplied, a cup drawn here) with the print band bent round its wall. The band is laid on in thin vertical strips,
 * each taken from where that part of a cylinder shows the artwork and narrowed with the cup's taper, then multiplied
 * into the paper so the photograph's own light and fibre stay on top of the ink.
 */

const STRIPS = 180;
const PAPER_LIGHT = "#f7f5ef";

let band: HTMLCanvasElement | null = null;
let speckle: HTMLCanvasElement | null = null;
let bent: HTMLCanvasElement | null = null;

/** Tiny gaps in the ink, as paper shows through a real print. */
function inkSpeckle(): HTMLCanvasElement {
  if (speckle) return speckle;
  speckle = document.createElement("canvas");
  speckle.width = 256;
  speckle.height = 256;
  const ctx = speckle.getContext("2d");
  if (ctx) {
    const pixels = ctx.createImageData(256, 256);
    let state = 7;
    for (let i = 0; i < pixels.data.length; i += 4) {
      state = (state * 1664525 + 1013904223) >>> 0;
      const value = state >>> 24;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 255;
      pixels.data[i + 3] = value > 236 ? (value - 236) * 5 : 0;
    }
    ctx.putImageData(pixels, 0, 0);
  }
  return speckle;
}

/** The stand-in cup: a tapered paper wall under one soft light, a rolled rim, a contact shadow. */
function drawPaperCup(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const zone = PRINT_ZONES.cup;
  const cx = zone.centre * w;
  const top = h * 0.11;
  const bottom = h * 0.89;
  // The wall continues the band's taper up to the rim and down to the base.
  const slope = (zone.halfTop - zone.halfBottom) / (zone.top - zone.bottom);
  const half = (y: number) => (zone.halfTop + slope * (y / h - zone.top)) * w;

  const shadow = ctx.createRadialGradient(cx, bottom, 0, cx, bottom, half(bottom) * 1.7);
  shadow.addColorStop(0, "rgba(0,0,0,0.5)");
  shadow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.translate(0, bottom);
  ctx.scale(1, 0.13);
  ctx.translate(0, -bottom);
  ctx.fillStyle = shadow;
  ctx.fillRect(0, bottom - h, w, h * 2);
  ctx.restore();

  const wall = ctx.createLinearGradient(cx - half(top), 0, cx + half(top), 0);
  wall.addColorStop(0, "#b9b6ae");
  wall.addColorStop(0.18, "#e6e3db");
  wall.addColorStop(0.42, PAPER_LIGHT);
  wall.addColorStop(0.7, "#dedbd3");
  wall.addColorStop(1, "#98958e");
  ctx.fillStyle = wall;
  ctx.beginPath();
  ctx.moveTo(cx - half(top), top);
  ctx.lineTo(cx + half(top), top);
  ctx.lineTo(cx + half(bottom), bottom - h * 0.006);
  ctx.quadraticCurveTo(cx, bottom + h * 0.008, cx - half(bottom), bottom - h * 0.006);
  ctx.closePath();
  ctx.fill();

  const rim = ctx.createLinearGradient(0, top - h * 0.012, 0, top + h * 0.014);
  rim.addColorStop(0, "#ffffff");
  rim.addColorStop(1, "#bdbab2");
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.roundRect(
    cx - half(top) - w * 0.012,
    top - h * 0.012,
    half(top) * 2 + w * 0.024,
    h * 0.026,
    h * 0.013,
  );
  ctx.fill();
}

export interface CupComposite {
  /** The photograph of the blank cup, once loaded; without it the cup is drawn. */
  photo: CanvasImageSource | null;
  ink: string;
  /** What the visitor typed, as typed. */
  text: string;
}

/** Draws the cup and its print into `canvas` (any size with the photograph's 4:5 shape). */
export function drawCupComposite(
  canvas: HTMLCanvasElement,
  { photo, ink, text }: CupComposite,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  if (photo) ctx.drawImage(photo, 0, 0, w, h);
  else drawPaperCup(ctx, w, h);
  if (!ink) return;

  band ??= document.createElement("canvas");
  band.width = 1400;
  band.height = Math.round(1400 / ARTWORK_ASPECT);
  drawCupArtwork(band, ink, text);
  const art = band.getContext("2d");
  if (art) {
    art.globalCompositeOperation = "destination-out";
    art.fillStyle = art.createPattern(inkSpeckle(), "repeat") ?? "transparent";
    art.fillRect(0, 0, band.width, band.height);
    art.globalCompositeOperation = "source-over";
  }

  const zone = PRINT_ZONES.cup;
  const cx = zone.centre * w;
  const top = zone.top * h;
  const tall = (zone.bottom - zone.top) * h;
  // The bent band is built on a sheet of its own (strips may overlap there), then multiplied into the cup once.
  bent ??= document.createElement("canvas");
  bent.width = w;
  bent.height = h;
  const sheet = bent.getContext("2d");
  if (!sheet) return;
  sheet.clearRect(0, 0, w, h);
  for (let i = 0; i < STRIPS; i += 1) {
    // u runs across the cup's width; the strip shows the artwork at the angle that part of the wall faces.
    const u0 = (i / STRIPS) * 2 - 1;
    const u1 = ((i + 1) / STRIPS) * 2 - 1;
    const angle0 = Math.asin(u0);
    const angle1 = Math.asin(u1);
    // The front of the cup shows half the band, centred on the first badge (a quarter of the way along).
    const sx = (0.25 + angle0 / (2 * Math.PI)) * band.width;
    const sw = Math.max(1, ((angle1 - angle0) / (2 * Math.PI)) * band.width);
    const facing = Math.sqrt(Math.max(0, 1 - ((u0 + u1) / 2) ** 2));
    // Seen from a little above, the band's middle hangs lower than its ends.
    const sag = zone.bow * h * facing;
    const x0 = cx + u0 * zone.halfTop * w;
    const dw = (u1 - u0) * zone.halfTop * w + 1;
    // The strip leans in with the cup's taper: a shear carries its foot towards the middle.
    const lean = (u0 * (zone.halfBottom - zone.halfTop) * w) / tall;
    sheet.setTransform(1, 0, lean, 1, x0 - lean * top, 0);
    sheet.drawImage(band, sx, 0, sw, band.height, 0, top + sag, dw, tall);
  }
  sheet.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(bent, 0, 0);
  ctx.globalCompositeOperation = "source-over";

  if (!photo) {
    // The drawn cup has no light of its own on the ink: shade the band as the wall turns away.
    const shade = ctx.createLinearGradient(cx - zone.halfTop * w, 0, cx + zone.halfTop * w, 0);
    shade.addColorStop(0, "rgba(0,0,0,0.42)");
    shade.addColorStop(0.2, "rgba(0,0,0,0.08)");
    shade.addColorStop(0.42, "rgba(255,255,255,0.1)");
    shade.addColorStop(0.72, "rgba(0,0,0,0.1)");
    shade.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = shade;
    ctx.fillRect(0, top - h * 0.02, w, tall + h * 0.04);
    ctx.globalCompositeOperation = "source-over";
  }
}
