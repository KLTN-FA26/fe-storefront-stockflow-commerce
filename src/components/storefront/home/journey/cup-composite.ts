import { ARTWORK_ASPECT, drawArtwork } from "../cup-demo-artwork";
import { PRINT_ZONES } from "../data/landing-assets";

/**
 * The cup with the visitor's print on it, as one flat picture: a photograph of a blank cup (or, until one is
 * supplied, a cup drawn here) with the print band bent round its wall. The band is laid on in thin vertical strips,
 * each taken from where that part of a cylinder shows the artwork and narrowed with the cup's taper, then multiplied
 * into the paper so the photograph's own light and fibre stay on top of the ink.
 */

const STRIPS = 240;
const PAPER_LIGHT = "#f7f5ef";

let band: HTMLCanvasElement | null = null;
let bent: HTMLCanvasElement | null = null;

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

/** A cup's printable wall on a picture, in shares of the picture's width and height (see `PRINT_ZONES.cup`). */
export interface CupWall {
  centre: number;
  /** The middle at the band's foot, for a cup that leans on its photograph; `centre` when left out. */
  footCentre?: number;
  top: number;
  bottom: number;
  halfTop: number;
  halfBottom: number;
  /** How far the band's middle hangs below its ends, for a cup seen from a little above. */
  bow: number;
  /** The same at the band's top edge, where the lens stood level with it (less, even upwards); `bow` when left out. */
  rise?: number;
}

/** The artwork as a band, drawn once per name and colour and shared by every cup. */
export function printBand(ink: string, text: string): HTMLCanvasElement {
  band ??= document.createElement("canvas");
  const key = `${ink}|${text}`;
  if (band.dataset.key === key) return band;
  band.dataset.key = key;
  band.width = 2940;
  band.height = Math.round(2940 / ARTWORK_ASPECT);
  drawArtwork(band, ink, text);
  // It is multiplied into paper, and the sheet of the film is paper itself.
  const ctx = band.getContext("2d");
  if (ctx) {
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, band.width, band.height);
    ctx.globalCompositeOperation = "source-over";
  }
  return band;
}

/**
 * Bends the band round a wall: thin vertical strips, each taken from where that part of a cylinder shows the artwork
 * and narrowed with the cup's taper. `fed` (0 to 1) is how much of the band has already been pulled off the cup past
 * its right edge: what is left has moved round by that much, and where the band has run out the wall is bare.
 */
export function bendBand(
  sheet: CanvasRenderingContext2D,
  art: HTMLCanvasElement,
  zone: CupWall,
  w: number,
  h: number,
  fed = 0,
): void {
  const cx = zone.centre * w;
  const top = zone.top * h;
  const tall = (zone.bottom - zone.top) * h;
  for (let i = 0; i < STRIPS; i += 1) {
    // u runs across the cup's width; the strip shows the artwork at the angle that part of the wall faces.
    const u0 = (i / STRIPS) * 2 - 1;
    const u1 = ((i + 1) / STRIPS) * 2 - 1;
    const angle0 = Math.asin(u0);
    const angle1 = Math.asin(u1);
    // The front of the cup shows half the band, centred on the first name (a quarter of the way along).
    const along = 0.25 + angle0 / (2 * Math.PI) - fed;
    if (0.5 - along >= 1) continue;
    const sx = (((along % 1) + 1) % 1) * art.width;
    const sw = Math.max(1, ((angle1 - angle0) / (2 * Math.PI)) * art.width);
    const facing = Math.sqrt(Math.max(0, 1 - ((u0 + u1) / 2) ** 2));
    // Seen from a little above, the band's middle hangs lower than its ends.
    const sag = zone.bow * h * facing;
    const sagTop = (zone.rise ?? zone.bow) * h * facing;
    const x0 = cx + u0 * zone.halfTop * w;
    const dw = (u1 - u0) * zone.halfTop * w + 1;
    // The strip leans in with the cup's taper: a shear carries its foot towards the middle.
    const aside = (zone.footCentre ?? zone.centre) - zone.centre;
    const lean = ((aside + u0 * (zone.halfBottom - zone.halfTop)) * w) / tall;
    sheet.setTransform(1, 0, lean, 1, x0 - lean * top, 0);
    sheet.drawImage(
      art,
      sx,
      0,
      Math.min(sw, art.width - sx),
      art.height,
      0,
      top + sagTop,
      dw,
      tall + sag - sagTop,
    );
  }
  sheet.setTransform(1, 0, 0, 1, 0, 0);
}

export interface CupComposite {
  /** The photograph of the blank cup, once loaded; without it the cup is drawn. */
  photo: CanvasImageSource | null;
  ink: string;
  /** What the visitor typed, as typed. */
  text: string;
  /** 0 to 1: how much of the band has been pulled off the cup (see `bendBand`). */
  fed?: number;
  /** The ground colour of a print laid over the bare cup: its last pixels at the sides take it, so no paper shows there. */
  edge?: string;
}

/** How far down the sides nothing but the ground colour comes, whichever way the cup is turned; and how wide a strip. */
const GROUND_ENDS = 0.7;
const SIDE = 0.006;

function inkSides(ctx: CanvasRenderingContext2D, photo: CanvasImageSource, colour: string) {
  const { width: w, height: h } = ctx.canvas;
  const zone = PRINT_ZONES.cup;
  bent ??= document.createElement("canvas");
  bent.width = w;
  bent.height = h;
  const sheet = bent.getContext("2d");
  if (!sheet) return;
  const down = zone.top + (zone.bottom - zone.top) * GROUND_ENDS;
  const half = zone.halfTop + (zone.halfBottom - zone.halfTop) * GROUND_ENDS;
  sheet.strokeStyle = colour;
  sheet.lineWidth = SIDE * 2 * w;
  for (const side of [-1, 1]) {
    sheet.beginPath();
    sheet.moveTo((zone.centre + side * zone.halfTop) * w, (zone.top + (zone.rise ?? 0)) * h);
    sheet.lineTo(((zone.footCentre ?? zone.centre) + side * half) * w, down * h);
    sheet.stroke();
  }
  sheet.globalCompositeOperation = "destination-in";
  sheet.drawImage(photo, 0, 0, w, h);
  sheet.globalCompositeOperation = "source-over";
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(bent, 0, 0);
  ctx.globalCompositeOperation = "source-over";
}

/** Draws the cup and its print into `canvas` (any size with the photograph's 4:5 shape). */
export function drawCupComposite(
  canvas: HTMLCanvasElement,
  { photo, ink, text, fed = 0, edge }: CupComposite,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  if (photo) ctx.drawImage(photo, 0, 0, w, h);
  else drawPaperCup(ctx, w, h);
  if (!ink) {
    if (photo && edge) inkSides(ctx, photo, edge);
    return;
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
  sheet.imageSmoothingQuality = "high";
  bendBand(sheet, printBand(ink, text), zone, w, h, fed);
  if (photo) {
    // Ink only where the paper is: the print ends with the cup's own outline.
    sheet.globalCompositeOperation = "destination-in";
    sheet.drawImage(photo, 0, 0, w, h);
    sheet.globalCompositeOperation = "source-over";
  }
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
