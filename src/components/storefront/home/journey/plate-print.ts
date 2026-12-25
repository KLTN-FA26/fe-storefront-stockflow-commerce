import { ARTWORK_ASPECT, drawArtwork } from "../cup-demo-artwork";
import { BLANKS, PLATE_HEIGHT, PLATE_WIDTH, printBlank } from "./blanks-print";
import { printBand } from "./cup-composite";
import { BEYOND, NEAR } from "./layout";

/**
 * The film's photograph of the blanks with the visitor's print baked into it (blanks-print.ts), so that it travels with
 * it: the whole of it, and the part of the front stack the lens comes out of as large as that is looked at.
 */

/** Work on a picture in pieces none of which is a frame's, to be done one after the other. */
export type Steps = readonly (() => void)[];

/** The extended photograph (scripts/extend-blanks.py) with its print in it, as one picture. */
export function printPlate(
  canvas: HTMLCanvasElement,
  photo: ImageBitmap,
  ink: string,
  name: string,
): Steps {
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  const scale = photo.width / (PLATE_WIDTH * (1 + BEYOND.left));
  const place = { scale, x: BEYOND.left * PLATE_WIDTH * scale, y: 0 };
  return [
    () => {
      Object.assign(canvas, { width: photo.width, height: photo.height });
      ctx.drawImage(photo, 0, 0);
      ctx.globalCompositeOperation = "multiply";
    },
    ...(ink ? BLANKS : []).map(
      (blank) => () => printBlank(ctx, blank, printBand(ink, name), place, blank.blur),
    ),
  ];
}

/** How wide the picture of the near part (`NEAR`) is, and the artwork for it: the photograph is a blur from so near. */
const NEAR_WIDTH = 2400;
const FINE = 3072;

/** Paper's grain: a small tile of it, evenly grey in the mean. */
let grain: HTMLCanvasElement | null = null;
function paperGrain(): HTMLCanvasElement {
  if (grain) return grain;
  grain = document.createElement("canvas");
  Object.assign(grain, { width: 256, height: 256 });
  const ctx = grain.getContext("2d")!;
  const data = ctx.createImageData(256, 256);
  for (let at = 0; at < data.data.length; at += 4) {
    const grey = 128 + (Math.random() + Math.random() - 1) * 120;
    data.data.fill(grey, at, at + 3);
    data.data[at + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  return grain;
}

/** That part, printed as large as it is looked at. */
export function printNear(
  canvas: HTMLCanvasElement,
  photo: ImageBitmap,
  ink: string,
  name: string,
): Steps {
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  const scale = NEAR_WIDTH / (NEAR.width * PLATE_WIDTH);
  const place = { scale, x: -NEAR.left * PLATE_WIDTH * scale, y: -NEAR.top * PLATE_HEIGHT * scale };
  const height = Math.round(NEAR.height * PLATE_HEIGHT * scale);
  const art = document.createElement("canvas");
  return [
    () => {
      Object.assign(canvas, { width: NEAR_WIDTH, height });
      const its = photo.width / (PLATE_WIDTH * (1 + BEYOND.left));
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        photo,
        (BEYOND.left + NEAR.left) * PLATE_WIDTH * its,
        NEAR.top * PLATE_HEIGHT * its,
        NEAR.width * PLATE_WIDTH * its,
        NEAR.height * PLATE_HEIGHT * its,
        0,
        0,
        NEAR_WIDTH,
        height,
      );
    },
    () => {
      if (!ink) return;
      Object.assign(art, { width: FINE, height: Math.round(FINE / ARTWORK_ASPECT) });
      drawArtwork(art, ink, name);
    },
    () => {
      if (!ink) return;
      ctx.globalCompositeOperation = "multiply";
      printBlank(ctx, BLANKS.at(-1)!, art, place, 0.8);
      art.width = 0;
    },
    () => {
      // Fibres and the cloud they lie in: coarse ones and fine ones, at a strength one sees and does not notice.
      ctx.globalCompositeOperation = "soft-light";
      for (const [wide, high, strength] of [
        [2.2, 1.4, 0.16],
        [9, 5, 0.1],
      ] as const) {
        const pattern = ctx.createPattern(paperGrain(), "repeat")!;
        pattern.setTransform(new DOMMatrix().scale(wide, high));
        ctx.globalAlpha = strength;
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, NEAR_WIDTH, height);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    },
  ];
}
