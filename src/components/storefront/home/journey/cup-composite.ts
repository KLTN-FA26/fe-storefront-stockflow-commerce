import { ARTWORK_ASPECT, drawArtwork } from "../cup-demo-artwork";
import { PRINT_ZONES } from "../data/landing-assets";

/**
 * The cup with the visitor's print on it, as one flat picture: a photograph of a blank cup with the
 * print band bent round its wall. The band is laid down in thin vertical strips,
 * each taken from where that part of a cylinder shows the artwork and narrowed with the cup's taper, and the photograph
 * is multiplied into it, so its own light and fibre lie on top of the ink.
 */

const STRIPS = 240;

/** The print goes a hair past the wall, where the cup's own outline ends it: no bare paper is left along its sides. */
const PAST = 0.0015;

/** As fine as the print is ever seen, unrolled across a large window. */
const BAND_WIDTH = 2048;

let band: HTMLCanvasElement | null = null;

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

/** The wall the print is laid round, flat (here) and as a sheet of its own (band-scene.ts): the two lie on one another. */
export const CUP_WALL = {
  ...PRINT_ZONES.cup,
  halfTop: PRINT_ZONES.cup.halfTop + PAST,
  halfBottom: PRINT_ZONES.cup.halfBottom + PAST,
} as const;

/** The artwork as a band, drawn once per name and colour and shared by every cup. */
export function printBand(ink: string, text: string): HTMLCanvasElement {
  band ??= document.createElement("canvas");
  const key = `${ink}|${text}`;
  if (band.dataset.key === key) return band;
  band.dataset.key = key;
  band.width = BAND_WIDTH;
  band.height = Math.round(BAND_WIDTH / ARTWORK_ASPECT);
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

interface CupComposite {
  /** The photograph of the blank cup; nothing is drawn before it is here. */
  photo: CanvasImageSource;
  /** Left out, the cup stays blank. */
  ink: string;
  /** What the visitor typed, as typed. */
  text: string;
}

/** How far the band is drawn past its two cut edges, in shares of the picture's height: the cut itself is one line. */
const TRIM = 0.002;

/** The band's outline on the picture: its two edges are halves of ellipses, its sides straight. */
function outline(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const { centre, footCentre, top, bottom, halfTop, halfBottom, rise, bow } = CUP_WALL;
  ctx.beginPath();
  // Up over the top one, where the lens stood lower than it.
  ctx.ellipse(centre * w, top * h, halfTop * w, -rise * h, 0, Math.PI, 0);
  ctx.ellipse(footCentre * w, bottom * h, halfBottom * w, bow * h, 0, 0, Math.PI);
  ctx.closePath();
}

let sleeve: HTMLCanvasElement | null = null;

/** Draws the cup and its print into `canvas` (any size with the photograph's 4:5 shape). */
export function drawCupComposite(
  canvas: HTMLCanvasElement,
  { photo, ink, text }: CupComposite,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(photo, 0, 0, w, h);
  if (!ink) return;
  sleeve ??= document.createElement("canvas");
  // This empties it too.
  Object.assign(sleeve, { width: w, height: h });
  const print = sleeve.getContext("2d");
  if (!print) return;
  print.save();
  outline(print, w, h);
  print.clip();
  print.imageSmoothingQuality = "high";
  const past = { ...CUP_WALL, top: CUP_WALL.top - TRIM, bottom: CUP_WALL.bottom + TRIM };
  bendBand(print, printBand(ink, text), past, w, h);
  print.restore();
  print.globalCompositeOperation = "multiply";
  print.drawImage(photo, 0, 0, w, h);
  // The cup's own outline and its shadow on the table stay as they were photographed: only what they cover changes.
  ctx.globalCompositeOperation = "source-atop";
  ctx.drawImage(sleeve, 0, 0);
  ctx.globalCompositeOperation = "source-over";
}
