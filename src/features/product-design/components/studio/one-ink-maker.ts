import { layInk, readTones, rgbOf, type OneInkSetting } from "../../engine";
import { bareName, pixelsOf, pngOf } from "./pixel-canvas";
import { MAX_ENLARGED } from "./one-ink-pictures";

/** A small logo is made larger up to this many pixels, so that its edges are round in print. */
const WANTED_PIXELS = 4_000_000;
/** The most the page's own thread works through (a few seconds, in stretches). */
const MAX_PIXELS = 16_000_000;
/** No longer than this at a time: the page answers in between. */
const STRETCH_MS = 12;
/** In the name of a file made here, so that the lists of the customer's own images leave it out (`isMadeFile`). */
const MARK = " (in 1 màu)";

/** Whether a stored image is one made here: the customer never picks one, they pick what it was made from. */
export const isMadeFile = (asset: { originalName: string }) =>
  asset.originalName.endsWith(`${MARK}.png`);

/** Runs `steps` to their end, letting the page paint and answer every `STRETCH_MS`. */
async function inStretches<T>(steps: Generator<void, T>, signal: AbortSignal): Promise<T> {
  let until = performance.now() + STRETCH_MS;
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
    if (performance.now() < until) continue;
    await new Promise((resolve) => setTimeout(resolve));
    signal.throwIfAborted();
    until = performance.now() + STRETCH_MS;
  }
}

/** The scale a picture of `width` × `height` is made at; `leastScale` keeps a huge one sharp where it sits. */
export function madeScale(width: number, height: number, leastScale: number): number {
  const total = width * height;
  if (total < WANTED_PIXELS) return Math.min(MAX_ENLARGED, Math.sqrt(WANTED_PIXELS / total));
  return Math.min(1, Math.max(leastScale, Math.sqrt(MAX_PIXELS / total)));
}

/**
 * The stored image `file` in one ink, as the PNG the design prints from: the ink where it is laid, see-through where
 * the stock stays bare.
 */
export async function makeOneInkFile(
  file: Blob,
  name: string,
  setting: OneInkSetting,
  { leastScale, signal }: { leastScale: number; signal: AbortSignal },
): Promise<{ file: File; widthPx: number; heightPx: number }> {
  const bitmap = await createImageBitmap(file);
  let image;
  try {
    signal.throwIfAborted();
    image = pixelsOf(bitmap, madeScale(bitmap.width, bitmap.height, leastScale));
  } finally {
    bitmap.close();
  }
  const tones = await inStretches(readTones(image, setting.photo), signal);
  const made = await inStretches(layInk(tones, setting, rgbOf(setting.color)), signal);
  const png = await pngOf(made);
  signal.throwIfAborted();
  return {
    file: new File([png], `${bareName(name, MARK) || "anh"}${MARK}.png`, { type: "image/png" }),
    widthPx: made.width,
    heightPx: made.height,
  };
}
