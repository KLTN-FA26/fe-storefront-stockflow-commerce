import { SERIF_FAMILY } from "./type";

/**
 * The demo print of the home page: the cup's unrolled print band drawn on a canvas. The same drawing is bent round
 * the cup, laid flat as the print template and carried by the blanks at the press, so a change shows on all of them.
 * The wall is solid in ink and the name is left out of it in bare paper, as large as the front of the cup can show.
 */

/** Width : height of the unrolled band of the 12oz sample cup (235 mm around, 96 mm high). */
export const ARTWORK_ASPECT = 2.45;

/** The name everything carries until the visitor types another, and again once the field is left empty. */
export const DEFAULT_NAME = "StockFlow";
export const NAME_MAX = 14;

/** Bare paper: it is the cup's material, the same in both themes. */
const PAPER = "#f4efe5";

/**
 * Four inks that print well solid on paper and on kraft. Fixed values, the same in the light and the dark theme: an
 * ink does not change with the page.
 */
export const INKS = [
  { name: "Đỏ gạch", colour: "#a93a22" },
  { name: "Xanh chàm", colour: "#213f78" },
  { name: "Xanh rêu", colour: "#355540" },
  { name: "Nâu cà phê", colour: "#523227" },
] as const;

/** The name's own lettering, as the font shorthand of a canvas: the heaviest italic, narrow. */
const lettering = (px: number) => `italic 900 ${px}px ${SERIF_FAMILY}`;
export const LETTERING = lettering(40);

/**
 * Sets the name in its lettering, centred at (x, y) by the height of its capitals - the marks above and below do not
 * push it off - and as large as `size` allows inside `room`.
 */
export function drawName(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  room: number,
): void {
  const set = (px: number) => {
    ctx.fontStretch = "condensed";
    ctx.font = lettering(px);
    return ctx.measureText(text).width;
  };
  const wide = set(size);
  if (wide > room) set((size * room) / wide);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, x, y + ctx.measureText("H").actualBoundingBoxAscent / 2);
}

/** The marks of the name: the front shows the band's first quarter; set twice, so a turning cup always shows one. */
const FRONTS = [0.25, 0.75] as const;

export function drawCupArtwork(canvas: HTMLCanvasElement, ink: string, text: string): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ink;
  ctx.fillRect(0, h * 0.13, w, h * 0.87);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, h * 0.165, w, h * 0.006);
  for (const at of FRONTS) drawName(ctx, text, w * at, h * 0.54, h * 0.42, w * 0.292);
}
