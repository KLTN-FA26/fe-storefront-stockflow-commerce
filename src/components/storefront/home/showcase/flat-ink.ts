import type { ProductLook } from "../data/product-looks";
import { cardRests } from "../journey/card";
import { PICTURE, sagOf } from "../showcase-print";

/**
 * Where on a product the ink lies flat, without hills, star or name: the place the camera goes into when it leaves the
 * products. Looked for on the print itself, so it holds for every product, layout, ink and season.
 */
export interface Spot {
  /** The middle of it, in shares of the photograph's width and height. */
  x: number;
  y: number;
  /** How wide it is, in shares of the photograph's width; as high as the window asks for. */
  wide: number;
}

/** The print is read this wide, and the photograph in steps of this many of its pixels. */
const READ = 480;
const STEP = 5;
/** Rows of steps looked at in one go. */
const SLICE = 90;
/** So far round a cup the wall still faces the lens. */
const FACING = 0.82;
/** How far a read colour may be off the ink's own. */
const NEAR = 26;

/** The place of the print seen at a point of the photograph, in shares of the print; null beside the print. */
export function printAt(look: ProductLook, x: number, y: number): readonly [number, number] | null {
  const { width: w, height: h } = PICTURE;
  if (look.shape === "BAG") {
    const { left, right, top, bottom } = look.panel;
    const [u, v] = [(x / w - left) / (right - left), (y / h - top) / (bottom - top)];
    return u > 0.02 && u < 0.98 && v > 0.02 && v < 0.98 ? [u, v] : null;
  }
  const { wall } = look;
  const sags = sagOf(look);
  let t = (y / h - wall.top) / (wall.bottom - wall.top);
  let across = 0;
  for (let pass = 0; pass < 3; pass += 1) {
    const left = wall.leftTop + (wall.leftBottom - wall.leftTop) * t;
    const right = wall.rightTop + (wall.rightBottom - wall.rightTop) * t;
    across = (x / w - (left + right) / 2) / ((right - left) / 2);
    if (Math.abs(across) >= FACING) return null;
    const sag = (sags[0] + (sags[1] - sags[0]) * t) * Math.sqrt(1 - across * across);
    t = (y / h - wall.top - sag) / (wall.bottom - wall.top);
  }
  return t > 0.02 && t < 0.98 ? [0.25 + Math.asin(across) / (2 * Math.PI), t] : null;
}

/** The largest place of the shape `aspect` (width by height) where every step is inked. */
export function largest(
  columns: number,
  rows: number,
  aspect: number,
  inked: (column: number, row: number) => boolean,
) {
  const line = columns + 1;
  const sums = new Int32Array(line * (rows + 1));
  for (let row = 0; row < rows; row += 1)
    for (let column = 0; column < columns; column += 1)
      sums[(row + 1) * line + column + 1] =
        (inked(column, row) ? 0 : 1) +
        sums[row * line + column + 1]! +
        sums[(row + 1) * line + column]! -
        sums[row * line + column]!;
  const fits = (wide: number) => {
    const high = Math.max(1, Math.round(wide / aspect));
    // A large place is looked for in larger strides: a little to the side it is as good.
    const stride = Math.max(1, wide >> 3);
    for (let row = 0; row + high <= rows; row += stride)
      for (let column = 0; column + wide <= columns; column += stride) {
        const [top, foot] = [row * line + column, (row + high) * line + column];
        if (sums[foot + wide]! - sums[foot]! - sums[top + wide]! + sums[top]! === 0)
          return { column: column + wide / 2, row: row + high / 2, wide };
      }
    return null;
  };
  let [low, high] = [0, columns];
  let best: ReturnType<typeof fits> = null;
  while (low < high) {
    const wide = Math.ceil((low + high) / 2);
    const found = fits(wide);
    if (found) [best, low] = [found, wide];
    else high = wide - 1;
  }
  return best;
}

const channels = (ink: string) =>
  [1, 3, 5].map((at) => Number.parseInt(ink.slice(at, at + 2), 16)) as [number, number, number];

/**
 * The largest place of flat `ink` on the product as it stands, for a window of the shape `aspect`. Worked out in slices:
 * it rests at every `yield`.
 */
export function* flatInk(
  look: ProductLook,
  flat: HTMLCanvasElement,
  ink: string,
  aspect: number,
): Generator<void | Promise<unknown>, Spot | null> {
  const read = document.createElement("canvas");
  read.width = READ;
  read.height = Math.round((READ * flat.height) / flat.width);
  const ctx = read.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(flat, 0, 0, read.width, read.height);
  // Reading it back waits for whatever else the card has to do.
  yield cardRests();
  const dots = ctx.getImageData(0, 0, read.width, read.height).data;
  const [red, green, blue] = channels(ink);
  const [columns, rows] = [Math.floor(PICTURE.width / STEP), Math.floor(PICTURE.height / STEP)];
  const inked = new Uint8Array(columns * rows);
  for (let row = 0; row < rows; row += 1) {
    if (row % SLICE === 0) yield;
    for (let column = 0; column < columns; column += 1) {
      const at = printAt(look, (column + 0.5) * STEP, (row + 0.5) * STEP);
      if (!at) continue;
      const dot = (Math.floor(at[1] * read.height) * READ + Math.floor(at[0] * READ)) * 4;
      const off = Math.max(
        Math.abs(dots[dot]! - red),
        Math.abs(dots[dot + 1]! - green),
        Math.abs(dots[dot + 2]! - blue),
      );
      if (dots[dot + 3]! > 250 && off < NEAR) inked[row * columns + column] = 1;
    }
  }
  yield;
  const found = largest(
    columns,
    rows,
    aspect,
    (column, row) => inked[row * columns + column] === 1,
  );
  return (
    found && {
      x: (found.column * STEP) / PICTURE.width,
      y: (found.row * STEP) / PICTURE.height,
      wide: (found.wide * STEP) / PICTURE.width,
    }
  );
}
