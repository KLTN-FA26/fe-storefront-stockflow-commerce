/**
 * Whether an uploaded image holds only black and white (kltn-docs 01 §4.10, 12 §4.3, owner decision 2026-12-02): on a
 * black-only template an image is never recoloured, so the studio only warns when it has other tones and the
 * Production Coordinator judges it at review.
 *
 * The image is sampled at `SAMPLE_PX` square; a pixel counts as another tone when it is opaque enough to print and is
 * coloured (its channels spread apart) or grey (neither dark nor light). An edge softened by anti-aliasing greys a few
 * pixels of any black logo, so a small share (`TONE_SHARE`) is still black and white.
 */

export type InkTones = "black-white" | "other";

const SAMPLE_PX = 64;
const PRINTED_ALPHA = 32;
/** Channel spread (0–255) above which a pixel is coloured. */
const COLOURED_SPREAD = 40;
/** Luminance (0–1) under which a pixel is black ink, above which it is white (no ink). */
const DARK = 0.2;
const LIGHT = 0.85;
/** Share of the printed pixels that may be another tone (anti-aliased edges). */
const TONE_SHARE = 0.03;

/** The tones of RGBA pixel data; null when nothing in it would print. Pure. */
export function inkTonesOfPixels(data: ArrayLike<number>): InkTones | null {
  let printed = 0;
  let other = 0;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if ((data[i + 3] ?? 0) < PRINTED_ALPHA) continue;
    printed += 1;
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (spread > COLOURED_SPREAD || (lum > DARK && lum < LIGHT)) other += 1;
  }
  if (printed === 0) return null;
  return other / printed > TONE_SHARE ? "other" : "black-white";
}

const cache = new WeakMap<object, InkTones | null>();

/** The tones of a decoded image (cached by image); null without one, or where there is no 2D canvas (no DOM, jsdom). */
export function inkTonesOf(source: CanvasImageSource | undefined): InkTones | null {
  if (source === undefined) return null;
  const hit = cache.get(source);
  if (hit !== undefined) return hit;
  let tones: InkTones | null = null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = SAMPLE_PX;
    canvas.height = SAMPLE_PX;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(source, 0, 0, SAMPLE_PX, SAMPLE_PX);
      tones = inkTonesOfPixels(ctx.getImageData(0, 0, SAMPLE_PX, SAMPLE_PX).data);
    }
  } catch {
    tones = null; // a tainted or undecodable image: unknown, the coordinator still sees it at review
  }
  cache.set(source, tones);
  return tones;
}
