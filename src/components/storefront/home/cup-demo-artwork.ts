/**
 * The demo print of the home page's cup: the cup's unrolled print band drawn on a canvas. The same drawing is bent
 * round the cup, laid flat as the print template, pulled as a proof and carried by the cups of the plant, so a change
 * shows on all of them. Colours come from theme tokens at run time (`readToken`), never typed here.
 */

/** Width : height of the unrolled band of the 12oz sample cup (≈ 235 mm around × 96 mm high). */
export const ARTWORK_ASPECT = 2.45;

/** What the badge says until the visitor types a name. */
export const DEFAULT_BADGE_TEXT = "TÊN QUÁN";
export const BADGE_TEXT_MAX = 14;

/** Paper stays white in both themes: it is the cup's material, not a surface of the page. */
const PAPER = "white";

/** The print colours a visitor can try, each a theme token. */
export const DEMO_SWATCHES = [
  { name: "Xanh dương", token: "--accent" },
  { name: "Xanh lá", token: "--positive-ink" },
  { name: "Tím", token: "--special-ink" },
  { name: "Cam đất", token: "--warning-ink" },
] as const;

/** A token's colour as the browser resolves it; empty on the server or when the token is missing. */
export function readToken(token: string): string {
  if (typeof window === "undefined") return "";
  return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
}

/** The page's display face, so the print on the cup is set in the same type as the page. */
function displayFace(): string {
  const face = readToken("--font-display");
  return face ? `${face}, system-ui, sans-serif` : "system-ui, sans-serif";
}

/** The shop's name reversed out of the sleeve, centred at (cx, cy); the type shrinks to stay inside `room`. */
function drawName(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  room: number,
  text: string,
) {
  const face = displayFace();
  const spaced = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  ctx.fillStyle = PAPER;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let fitted = size;
  spaced.letterSpacing = `${Math.round(fitted * 0.05)}px`;
  ctx.font = `800 ${Math.round(fitted)}px ${face}`;
  const width = ctx.measureText(text).width;
  if (width > room) {
    fitted *= room / width;
    spaced.letterSpacing = `${Math.round(fitted * 0.05)}px`;
    ctx.font = `800 ${Math.round(fitted)}px ${face}`;
  }
  ctx.fillText(text, cx, cy + fitted * 0.04);
  spaced.letterSpacing = "0px";
}

/**
 * Draws the band: white paper and a coloured sleeve across the middle with the shop's name reversed out of it, set
 * twice, a quarter of the way round on each side of the glue seam (as many shops print it), so a turning cup always
 * shows one. A small ring sits between the two. Nothing else is printed: no size, no claim the page cannot stand by.
 */
export function drawCupArtwork(canvas: HTMLCanvasElement, ink: string, text: string): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const label = text.trim().toUpperCase() || DEFAULT_BADGE_TEXT;
  const { width: w, height: h } = canvas;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = ink;
  ctx.fillRect(0, h * 0.2, w, h * 0.6);
  // Two hairlines of paper inside the sleeve's edges.
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, h * 0.255, w, h * 0.008);
  ctx.fillRect(0, h * 0.737, w, h * 0.008);

  const cy = h * 0.5;
  drawName(ctx, w * 0.25, cy, h * 0.2, w * 0.3, label);
  drawName(ctx, w * 0.75, cy, h * 0.2, w * 0.3, label);

  ctx.strokeStyle = PAPER;
  ctx.lineWidth = h * 0.012;
  for (const x of [0, w * 0.5, w]) {
    ctx.beginPath();
    ctx.arc(x, cy, h * 0.05, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, cy, h * 0.012, 0, Math.PI * 2);
    ctx.fillStyle = PAPER;
    ctx.fill();
  }
}
