import type { PixelImage } from "../../engine";
import { bareName, pixelsOf, pngOf } from "./pixel-canvas";

/** The most pixels cut on the page's own thread (about 1.5 s); a larger image is made smaller first. */
const MAX_CUT_PIXELS = 16_000_000;
/** The longest edge of the copy the dialog cuts again at every move of the slider. */
const PREVIEW_MAX_EDGE = 800;
const MARK = "-xoa-nen";

/** The image to cut: as it is stored (or as `scaleOf` allows), and a small copy to try settings on. */
export type CutoutImage = { full: PixelImage; preview: PixelImage };

/**
 * Decodes a stored image. One over `MAX_CUT_PIXELS` is made smaller, never under `leastScale`: what it needs to stay
 * sharp in print where it sits.
 */
export async function readCutoutImage(file: Blob, leastScale: number): Promise<CutoutImage> {
  const bitmap = await createImageBitmap(file);
  try {
    const { width, height } = bitmap;
    const scale = Math.min(1, Math.max(leastScale, Math.sqrt(MAX_CUT_PIXELS / (width * height))));
    return {
      full: pixelsOf(bitmap, scale),
      preview: pixelsOf(bitmap, Math.min(1, PREVIEW_MAX_EDGE / Math.max(width, height))),
    };
  } finally {
    bitmap.close();
  }
}

/** `image` as a PNG file, named after the image it was cut from. */
export async function cutoutFile(image: PixelImage, sourceName: string): Promise<File> {
  const png = await pngOf(image);
  return new File([png], `${bareName(sourceName, MARK)}${MARK}.png`, { type: "image/png" });
}
