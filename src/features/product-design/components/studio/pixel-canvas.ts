import type { PixelImage } from "../../engine";

// Between the browser's pictures and the pixels the engine works on.

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("No 2D canvas to read the image on");
  return { canvas, context };
}

/** The pixels of `picture`, `scale` times its size. */
export function pixelsOf(
  picture: CanvasImageSource & { width: number; height: number },
  scale: number,
): PixelImage {
  const width = Math.max(1, Math.round(picture.width * scale));
  const height = Math.max(1, Math.round(picture.height * scale));
  const { context } = canvasOf(width, height);
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, 0, 0, width, height);
  return context.getImageData(0, 0, width, height);
}

export function canvasWith(image: PixelImage): HTMLCanvasElement {
  const { canvas, context } = canvasOf(image.width, image.height);
  context.putImageData(new ImageData(image.data, image.width, image.height), 0, 0);
  return canvas;
}

/** `image` as a PNG: JPEG keeps no transparency. */
export async function pngOf(image: PixelImage): Promise<Blob> {
  const canvas = canvasWith(image);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The PNG could not be encoded"))),
      "image/png",
    );
  });
}

/** `name` without its extension and without `mark`, which a file made from it carries. */
export const bareName = (name: string, mark: string) => {
  const bare = name.replace(/\.[a-z0-9]{1,5}$/i, "");
  return bare.endsWith(mark) ? bare.slice(0, -mark.length) : bare;
};
