import type { PixelImage } from "../../engine";

/** The most pixels cut on the page's own thread (about 1.5 s); a larger image is made smaller first. */
const MAX_CUT_PIXELS = 16_000_000;
/** The longest edge of the copy the dialog cuts again at every move of the slider. */
const PREVIEW_MAX_EDGE = 800;

/** The image to cut: as it is stored (or as `scaleOf` allows), and a small copy to try settings on. */
export type CutoutImage = { full: PixelImage; preview: PixelImage };

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("No 2D canvas to read the image on");
  return { canvas, context };
}

function pixelsOf(bitmap: ImageBitmap, scale: number): PixelImage {
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const { context } = canvasOf(width, height);
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, width, height);
  return context.getImageData(0, 0, width, height);
}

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

/** `image` as a PNG file (JPEG keeps no transparency), named after the image it was cut from. */
export async function cutoutFile(image: PixelImage, sourceName: string): Promise<File> {
  const { canvas, context } = canvasOf(image.width, image.height);
  context.putImageData(new ImageData(image.data, image.width, image.height), 0, 0);
  const png = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The PNG could not be encoded"))),
      "image/png",
    );
  });
  const name = sourceName.replace(/\.[a-z0-9]{1,5}$/i, "").replace(/-xoa-nen$/, "");
  return new File([png], `${name}-xoa-nen.png`, { type: "image/png" });
}
