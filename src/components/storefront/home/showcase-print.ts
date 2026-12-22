import { drawName } from "./cup-demo-artwork";
import type { PrintLayout } from "./data/print-facts";
import type { ProductLook } from "./data/product-looks";

/**
 * The print of the product showcase, drawn on the product's photograph. A cup's print is worked out the way a printer
 * lays it on: every point of the photographed wall is looked up on the wall unrolled, so a round mark is round on the
 * cup's own surface, bends away with it at the sides and never passes its edge. A bag's lies flat on its panel. The ink
 * is then taken into the material the way that material takes it, and the thing is stood on the floor: the dark under
 * its foot and its likeness in the wet concrete.
 */

/** The photograph as drawn, and the strip of floor under it that is drawn with it, in canvas pixels. */
export const PICTURE = { width: 720, height: 900, floor: 140 } as const;
const MARK = 512;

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

/** The mark on a square of its own: in ink on the bare material, or left clear in a field of ink. */
function drawMark(ink: string, name: string, inField: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = MARK;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;
  if (inField) {
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, MARK, MARK);
    windowed(ctx, MARK / 2, MARK / 2, MARK * 0.47, ink, name);
  } else disc(ctx, MARK / 2, MARK / 2, MARK * 0.49, ink, name);
  return canvas;
}

/** Every pixel of a cup's wall: where it is, how far round the wall, how far down it, and the wall's radius there. */
interface Wall {
  pixel: Int32Array;
  round: Float32Array;
  down: Float32Array;
  radius: Float32Array;
  /** 0 to 1 over the last pixel at either side. */
  edge: Float32Array;
  /** The wall's height, and its radius half-way down: what the mark's size goes by. */
  tall: number;
  middle: number;
}
/** How far the print's rows sag toward the lens, at the wall's top and foot, in shares of the picture's height. */
const SAG = [0.024, 0.018] as const;

function unroll(wall: Extract<ProductLook, { shape: "CUP" }>["wall"]): Wall {
  const { width: w, height: h } = PICTURE;
  const top = wall.top * h;
  const tall = (wall.bottom - wall.top) * h;
  const pixel: number[] = [];
  const round: number[] = [];
  const down: number[] = [];
  const radius: number[] = [];
  const edge: number[] = [];
  const at = (t: number) => ({
    left: (wall.leftTop + (wall.leftBottom - wall.leftTop) * t) * w,
    right: (wall.rightTop + (wall.rightBottom - wall.rightTop) * t) * w,
  });
  for (let y = Math.floor(top); y < top + tall + SAG[0] * h; y += 1)
    for (let x = 0; x < w; x += 1) {
      let t = (y - top) / tall;
      let across = 0;
      let half = 1;
      // The row a point belongs to sags by how far it faces the lens, which depends on the row: two rounds settle it.
      for (let pass = 0; pass < 3; pass += 1) {
        const { left, right } = at(t);
        half = (right - left) / 2;
        across = (x + 0.5 - (left + right) / 2) / half;
        if (Math.abs(across) >= 1) break;
        const sag = (SAG[0] + (SAG[1] - SAG[0]) * t) * h * Math.sqrt(1 - across * across);
        t = (y + 0.5 - top - sag) / tall;
      }
      if (Math.abs(across) >= 1 || t < 0 || t > 1) continue;
      pixel.push(y * w + x);
      round.push(Math.asin(across));
      down.push(t * tall);
      radius.push(half);
      edge.push(Math.min(1, (1 - Math.abs(across)) * half));
    }
  const { left, right } = at(0.5);
  return {
    pixel: Int32Array.from(pixel),
    round: Float32Array.from(round),
    down: Float32Array.from(down),
    radius: Float32Array.from(radius),
    edge: Float32Array.from(edge),
    tall,
    middle: (right - left) / 2,
  };
}

/** Where round the wall the marks stand, in turns, for each layout. */
const MARKS: Record<PrintLayout, readonly number[]> = {
  ONE_SIDE: [0],
  TWO_SIDES: [0, 0.5],
  FULL_WRAP: [0, 0.5],
};
/** The field of a sleeve, down the wall. */
const FIELD = [0.12, 0.88] as const;

export interface Artwork {
  layout: PrintLayout;
  mark: HTMLCanvasElement;
  /** The mark's own pixels. */
  dots: Uint8ClampedArray;
  ink: readonly [number, number, number];
}

export function artworkOf(layout: PrintLayout, ink: string, name: string): Artwork {
  const mark = drawMark(ink, name, layout === "FULL_WRAP");
  const ctx = mark.getContext("2d");
  const dots = ctx?.getImageData(0, 0, MARK, MARK).data ?? new Uint8ClampedArray(MARK * MARK * 4);
  // The mark's own corner is bare field, or nothing: the ink is read off a dot of it that is always covered.
  const spot = document.createElement("canvas").getContext("2d");
  if (spot) {
    spot.fillStyle = ink;
    spot.fillRect(0, 0, 1, 1);
  }
  const [r = 0, g = 0, b = 0] = spot?.getImageData(0, 0, 1, 1).data ?? [];
  return { layout, mark, dots, ink: [r, g, b] };
}

let sheet: HTMLCanvasElement | null = null;
let small: HTMLCanvasElement | null = null;
const walls = new Map<string, Wall>();

/** Lays the print round the cup, `turn` turns on, on a clear sheet the size of the photograph. */
function wrap(on: CanvasRenderingContext2D, wall: Wall, art: Artwork, turn: number) {
  const { width: w, height: h } = PICTURE;
  const image = on.createImageData(w, h);
  const out = image.data;
  const { dots, ink } = art;
  const field = art.layout === "FULL_WRAP";
  const size = field ? 0.56 * wall.middle : 0.6 * wall.middle;
  const reach = MARK / 2 / size;
  const centre = wall.tall * 0.5;
  const marks = MARKS[art.layout];
  const TURN = Math.PI * 2;
  for (let i = 0; i < wall.pixel.length; i += 1) {
    const at = wall.pixel[i]! * 4;
    const down = wall.down[i]!;
    let alpha = 0;
    let r = ink[0];
    let g = ink[1];
    let b = ink[2];
    if (field)
      alpha =
        255 *
        Math.min(
          1,
          Math.max(0, down - FIELD[0] * wall.tall + 0.5),
          Math.max(0, FIELD[1] * wall.tall - down + 0.5),
        );
    for (const mark of marks) {
      let away = wall.round[i]! - (mark - turn) * TURN;
      away -= Math.round(away / TURN) * TURN;
      const u = away * wall.radius[i]! * reach + MARK / 2 - 0.5;
      const v = (down - centre) * reach + MARK / 2 - 0.5;
      if (u < 0 || v < 0 || u >= MARK - 1 || v >= MARK - 1) continue;
      const x = Math.floor(u);
      const y = Math.floor(v);
      const p = (y * MARK + x) * 4;
      const fx = u - x;
      const fy = v - y;
      const corner = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
      const from = [p, p + 4, p + MARK * 4, p + MARK * 4 + 4];
      alpha = r = g = b = 0;
      for (let k = 0; k < 4; k += 1) {
        const share = corner[k]! * dots[from[k]! + 3]!;
        alpha += share;
        r += share * dots[from[k]!]!;
        g += share * dots[from[k]! + 1]!;
        b += share * dots[from[k]! + 2]!;
      }
      if (alpha > 0) {
        r /= alpha;
        g /= alpha;
        b /= alpha;
      }
      break;
    }
    out[at] = r;
    out[at + 1] = g;
    out[at + 2] = b;
    out[at + 3] = alpha * wall.edge[i]!;
  }
  on.putImageData(image, 0, 0);
}

/** Takes what is on `inked` into the photograph already drawn on `ctx`, as the product's material takes ink. */
function soak(
  ctx: CanvasRenderingContext2D,
  inked: HTMLCanvasElement,
  photo: CanvasImageSource,
  surface: ProductLook["surface"],
) {
  const { width: w, height: h } = PICTURE;
  const on = inked.getContext("2d");
  if (!on) return;
  if (surface === "paper") {
    // Ink only where the paper is (clear plastic has no such outline: its wall is see-through in the picture).
    on.globalCompositeOperation = "destination-in";
    on.drawImage(photo, 0, 0, w, h);
    on.globalCompositeOperation = "source-over";
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(inked, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    return;
  }
  // A film of ink on clear plastic: it covers what is behind, and the wall's own shine lies over it again.
  on.globalCompositeOperation = "source-atop";
  on.globalAlpha = 0.07;
  on.drawImage(photo, 0, 0, w, h);
  on.globalAlpha = 1;
  on.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 0.95;
  ctx.drawImage(inked, 0, 0);
  ctx.globalAlpha = 1;
}

/** Stands what is drawn on the floor: its likeness in the wet, then the dark where it touches the ground. */
function stand(ctx: CanvasRenderingContext2D, look: ProductLook) {
  const { width: w, height: h, floor } = PICTURE;
  const foot = look.foot * h;
  small ??= document.createElement("canvas");
  // Drawn small and laid down large: the floor is not a mirror.
  small.width = w / 5;
  small.height = floor / 5;
  const low = small.getContext("2d");
  if (!low) return;
  low.setTransform(0.2, 0, 0, -0.2, 0, 0);
  low.drawImage(ctx.canvas, 0, foot - floor, w, floor, 0, -floor, w, floor);
  low.setTransform(1, 0, 0, 1, 0, 0);
  low.globalCompositeOperation = "destination-in";
  const fade = low.createLinearGradient(0, 0, 0, floor / 5);
  fade.addColorStop(0, "rgb(0 0 0 / 26%)");
  fade.addColorStop(0.35, "rgb(0 0 0 / 13%)");
  fade.addColorStop(1, "transparent");
  low.fillStyle = fade;
  low.fillRect(0, 0, w / 5, floor / 5);
  low.globalCompositeOperation = "source-over";
  ctx.globalCompositeOperation = "destination-over";
  const [left, right] = look.base;
  const middle = ((left + right) / 2) * w;
  const half = ((right - left) / 2) * w;
  // Close under it, and a wider, fainter one away from the lamp.
  for (const [dx, wide, high, dark] of [
    [0, 1.05, 0.013, 0.95],
    [0.1, 1.5, 0.034, 0.62],
  ] as const) {
    ctx.save();
    ctx.translate(middle + dx * half, foot - h * 0.004);
    ctx.scale(half * wide, h * high);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadow.addColorStop(0, `rgb(0 0 0 / ${dark})`);
    shadow.addColorStop(0.72, `rgb(0 0 0 / ${dark * 0.55})`);
    shadow.addColorStop(1, "transparent");
    ctx.fillStyle = shadow;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  ctx.drawImage(small, 0, foot, w, floor);
  ctx.globalCompositeOperation = "source-over";
}

/**
 * Draws the product with its print. `turn` (in turns) carries a cup's print round its wall, so a slowly turning cup
 * shows one mark per turn, two, or the sleeve all the way; a bag ignores it.
 */
export function drawPrinted(
  canvas: HTMLCanvasElement,
  photo: CanvasImageSource,
  look: ProductLook,
  art: Artwork,
  turn: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = PICTURE;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(photo, 0, 0, w, h);
  sheet ??= document.createElement("canvas");
  if (sheet.width !== w) {
    sheet.width = w;
    sheet.height = h;
  }
  const on = sheet.getContext("2d");
  if (!on) return;
  if (look.shape === "CUP") {
    let wall = walls.get(look.picture);
    if (!wall) walls.set(look.picture, (wall = unroll(look.wall)));
    wrap(on, wall, art, turn);
  } else {
    on.clearRect(0, 0, w, h);
    const left = look.panel.left * w;
    const top = look.panel.top * h;
    const wide = (look.panel.right - look.panel.left) * w;
    const tall = (look.panel.bottom - look.panel.top) * h;
    // On whole pixels, or the window cut for the mark would show its own edge.
    const size = Math.round(Math.min(wide, tall) * 0.56);
    const x = Math.round(left + (wide - size) / 2);
    const y = Math.round(top + (tall - size) / 2);
    if (art.layout === "FULL_WRAP") {
      on.fillStyle = `rgb(${art.ink.join(" ")})`;
      // A little past the paper's edge, which then cuts it.
      on.fillRect(left - 5, top, wide + 10, tall + 5);
      on.clearRect(x, y, size, size);
    }
    on.drawImage(art.mark, x, y, size, size);
  }
  soak(ctx, sheet, photo, look.surface);
  stand(ctx, look);
}
