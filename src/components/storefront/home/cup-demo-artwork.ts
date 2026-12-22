import { BRAND } from "@/constants/brand";

import { SERIF_FAMILY } from "./type";

/**
 * The demo print of the home page: the cup's unrolled print band drawn on a canvas. The same drawing is bent round
 * the cup, laid flat as the print template and carried by the blanks at the press, so a change shows on all of them.
 * The wall is solid in ink and the name is left out of it in bare paper, as large as the front of the cup can show.
 */

/** Width : height of the unrolled band of the 12oz sample cup (235 mm around, 96 mm high). */
export const ARTWORK_ASPECT = 2.45;

/** The name everything carries until the visitor types another, and again once the field is left empty. */
export const DEFAULT_NAME = `${BRAND.wordmark.primary}${BRAND.wordmark.accent}`;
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
function drawName(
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

/** The name as it sits in a round mark: a long one of several words is set on two lines, or it could not be read. */
export function linesOf(text: string): readonly string[] {
  const words = text.trim().split(/\s+/);
  if (words.length < 2 || text.length < 10) return [text];
  const cuts = words.slice(1).map((_, at) => {
    const lines = [words.slice(0, at + 1).join(" "), words.slice(at + 1).join(" ")];
    return { lines, wide: Math.max(...lines.map((line) => line.length)) };
  });
  return cuts.reduce((best, cut) => (cut.wide < best.wide ? cut : best)).lines;
}

function nameIn(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, r: number) {
  const lines = linesOf(text);
  if (lines.length === 1) return drawName(ctx, text, cx, cy, r * 0.62, r * 1.4);
  lines.forEach((line, row) =>
    drawName(ctx, line, cx, cy + (row - 0.5) * r * 0.52, r * 0.38, r * 1.12),
  );
}

/** The mark: a disc of ink with the name and a dotted ring left clear in it. */
function disc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  ink: string,
  text: string,
) {
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = "destination-out";
  ctx.lineWidth = r * 0.045;
  ctx.setLineDash([r * 0.045, r * 0.09]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  nameIn(ctx, text, cx, cy, r);
  ctx.globalCompositeOperation = "source-over";
}

/** The mark inside a field of ink: a clear round window with the ring and the name in ink. */
function windowed(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  ink: string,
  text: string,
) {
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = r * 0.045;
  ctx.setLineDash([r * 0.045, r * 0.09]);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  nameIn(ctx, text, cx, cy, r);
}

/**
 * The artwork, for everything that is printed: the whole band of the sample cup, the round mark alone, or the mark's
 * square inside a field of ink. It fills the canvas it is given; a new design replaces what is drawn here and nothing
 * else.
 */
export function drawArtwork(
  canvas: HTMLCanvasElement,
  form: "BAND" | "MARK" | "FIELD",
  ink: string,
  text: string,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  if (form === "MARK") return disc(ctx, w / 2, h / 2, w * 0.49, ink, text);
  if (form === "FIELD") {
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, w, h);
    return windowed(ctx, w / 2, h / 2, w * 0.47, ink, text);
  }
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ink;
  ctx.fillRect(0, h * 0.13, w, h * 0.87);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, h * 0.165, w, h * 0.006);
  for (const at of FRONTS) drawName(ctx, text, w * at, h * 0.54, h * 0.42, w * 0.292);
}
