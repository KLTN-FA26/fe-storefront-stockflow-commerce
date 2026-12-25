/**
 * The visitor's print on the blanks off the die cutter: carried onto the edges measured on their photograph and
 * multiplied in, so the picture's own light, grain and focus stay on the ink.
 */

export const PLATE_WIDTH = 2240;
export const PLATE_HEIGHT = 1260;

type Point = readonly [number, number];
/** An arc by its left end, its middle and its right end. */
type Arc = readonly [Point, Point, Point];
type Ctx = CanvasRenderingContext2D;
/** Where the plate lies on a canvas: how large, and where its corner is. */
export interface Place {
  scale: number;
  x: number;
  y: number;
}
export const WHOLE: Place = { scale: 1, x: 0, y: 0 };

let layer: HTMLCanvasElement | null = null;

/**
 * Lays `art` on a clear sheet in small cells, each carried to where `at` puts it (both 0 to 1, in the plate's pixels),
 * and that sheet on the picture.
 */
function lay(
  ctx: Ctx,
  art: HTMLCanvasElement,
  at: (u: number, v: number) => Point,
  place: Place,
  { columns = 48, rows = 24, blur = 0, strength = 1 },
) {
  const there = (u: number, v: number): Point => {
    const [x, y] = at(u, v);
    return [place.x + x * place.scale, place.y + y * place.scale];
  };
  const grid = Array.from({ length: rows + 1 }, (_, row) =>
    Array.from({ length: columns + 1 }, (__, column) => there(column / columns, row / rows)),
  );
  const [xs, ys] = [0, 1].map((axis) => grid.flat().map((point) => point[axis]!));
  const air = Math.ceil(blur * 3) + 4;
  const left = Math.floor(Math.max(0, Math.min(...xs!) - air));
  const top = Math.floor(Math.max(0, Math.min(...ys!) - air));
  const width = Math.ceil(Math.min(ctx.canvas.width, Math.max(...xs!) + air)) - left;
  const height = Math.ceil(Math.min(ctx.canvas.height, Math.max(...ys!) + air)) - top;
  if (width <= 0 || height <= 0) return;

  layer ??= document.createElement("canvas");
  // This clears it too.
  Object.assign(layer, { width, height });
  const on = layer.getContext("2d")!;
  const sw = art.width / columns;
  const sh = art.height / rows;
  on.imageSmoothingQuality = "high";
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const origin = grid[row]![column]!;
      const across = grid[row]![column + 1]!;
      const down = grid[row + 1]![column]!;
      if (Math.max(origin[0], across[0]) < left || Math.min(origin[0], across[0]) > left + width)
        continue;
      on.setTransform(
        (across[0] - origin[0]) / sw,
        (across[1] - origin[1]) / sw,
        (down[0] - origin[0]) / sh,
        (down[1] - origin[1]) / sh,
        origin[0] - left,
        origin[1] - top,
      );
      // Over its edges a little, or the seams between the cells show.
      const over = 6;
      on.drawImage(art, column * sw, row * sh, sw + over, sh + over, 0, 0, sw + over, sh + over);
    }
  }
  ctx.globalAlpha = strength;
  if (blur) ctx.filter = `blur(${blur}px)`;
  ctx.drawImage(layer, left, top);
  ctx.filter = "none";
  ctx.globalAlpha = 1;
  // As large as a window, and not needed again before the next name.
  layer.width = 0;
}

/** S3: the top sheet of each stack, its outer and its inner edge, in the plate's own pixels; the back ones first. */
export const BLANKS: readonly { outer: Arc; inner: Arc; blur: number }[] = [
  {
    outer: [[583, 301], [960, 251], [1381, 337]],
    inner: [[673, 406], [925, 379], [1183, 434]],
    blur: 1.5,
  },
  {
    outer: [[85, 522], [562, 412], [1055, 514]],
    inner: [[210, 643], [530, 590], [849, 646]],
    blur: 0.9,
  },
  {
    outer: [[1233, 464], [1700, 402], [2190, 551]],
    inner: [[1369, 597], [1665, 569], [1990, 669]],
    blur: 0.9,
  },
  {
    outer: [[636, 768], [1255, 632], [1906, 842]],
    inner: [[809, 967], [1235, 894], [1684, 1013]],
    blur: 0.4,
  },
]; // prettier-ignore

/** The point a share `u` of the way along an arc. */
const on = ([from, middle, to]: Arc, u: number): Point => {
  const [a, b, c] = [(1 - u) * (1 - 2 * u), 4 * u * (1 - u), u * (2 * u - 1)];
  return [a * from[0] + b * middle[0] + c * to[0], a * from[1] + b * middle[1] + c * to[1]];
};

/** Lays the print on one of the blanks, light areas clear. */
export function printBlank(
  ctx: Ctx,
  { outer, inner }: (typeof BLANKS)[number],
  art: HTMLCanvasElement,
  place: Place,
  blur: number,
) {
  // A little inside the cut, where print ends.
  const at = (u: number, v: number): Point => {
    const along = 0.015 + u * 0.97;
    const down = 0.045 + v * 0.93;
    const [[x0, y0], [x1, y1]] = [on(outer, along), on(inner, along)];
    return [x0 + (x1 - x0) * down, y0 + (y1 - y0) * down];
  };
  lay(ctx, art, at, place, { columns: 96, rows: 12, blur, strength: 0.92 });
}
