import { drawArtwork } from "./cup-demo-artwork";
import type { PrintLayout } from "./data/print-facts";
import type { ProductLook } from "./data/product-looks";

/**
 * The print of the product showcase, drawn on the product's photograph. A cup's print is worked out the way a printer
 * lays it on: every point of the photographed wall is looked up on the wall unrolled, so the hills run round the cup's
 * own surface, bend away with it at the sides and never pass its edge. A bag's lies flat on its panel. The ink is then
 * taken into the material the way that material takes it, and the thing is stood on the floor: the dark under its foot
 * and its likeness in the wet concrete.
 */

/** The photograph as drawn, and the strip of floor under it that is drawn with it, in canvas pixels. */
export const PICTURE = { width: 720, height: 900, floor: 140 } as const;

/** Every pixel of a cup's wall: where it is, how far round the wall, how far down it, and the wall's radius there. */
interface Wall {
  pixel: Int32Array;
  round: Float32Array;
  down: Float32Array;
  radius: Float32Array;
  /** 0 to 1 over the last pixel at either side. */
  edge: Float32Array;
  /** The wall's height. */
  tall: number;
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
  return {
    pixel: Int32Array.from(pixel),
    round: Float32Array.from(round),
    down: Float32Array.from(down),
    radius: Float32Array.from(radius),
    edge: Float32Array.from(edge),
    tall,
  };
}

/** How much of the thing each layout prints. */
const SIDES = { ONE_SIDE: 1, TWO_SIDES: 2, FULL_WRAP: "ALL" } as const satisfies Record<
  PrintLayout,
  unknown
>;

export interface Artwork {
  /** The print laid straight: a cup's wall unrolled, or a bag's front. */
  flat: HTMLCanvasElement;
  /** Its pixels, for a cup, whose wall is looked up point by point. */
  dots: Uint8ClampedArray | null;
}

export function artworkOf(
  look: ProductLook,
  layout: PrintLayout,
  ink: string,
  name: string,
): Artwork {
  const { width: w, height: h } = PICTURE;
  const flat = document.createElement("canvas");
  const print = { sides: SIDES[layout], clear: look.surface === "plastic" };
  if (look.shape === "BAG") {
    const { left, right, top, bottom } = look.panel;
    flat.width = Math.round((right - left) * w * 2);
    flat.height = Math.round((bottom - top) * h * 2);
    drawArtwork(flat, ink, name, print);
    return { flat, dots: null };
  }
  const { wall } = look;
  const middle = (wall.rightTop - wall.leftTop + wall.rightBottom - wall.leftBottom) / 4;
  flat.width = 1500;
  flat.height = Math.round((1500 * (wall.bottom - wall.top) * h) / (2 * Math.PI * middle * w));
  const ctx = flat.getContext("2d", { willReadFrequently: true });
  drawArtwork(flat, ink, name, print);
  return { flat, dots: ctx?.getImageData(0, 0, flat.width, flat.height).data ?? null };
}

let sheet: HTMLCanvasElement | null = null;
let small: HTMLCanvasElement | null = null;
const walls = new Map<string, Wall>();

/** Lays the print round the cup, `turn` turns on, on a clear sheet the size of the photograph. */
function wrap(on: CanvasRenderingContext2D, wall: Wall, { flat, dots }: Artwork, turn: number) {
  const { width: w, height: h } = PICTURE;
  const image = on.createImageData(w, h);
  const out = image.data;
  if (!dots) return;
  const { width: aw, height: ah } = flat;
  const TURN = Math.PI * 2;
  for (let i = 0; i < wall.pixel.length; i += 1) {
    const at = wall.pixel[i]! * 4;
    const angle = wall.round[i]!;
    const along = (0.25 + angle / TURN + turn) * aw - 0.5;
    const v = Math.max(0, Math.min(ah - 1.001, (wall.down[i]! / wall.tall) * ah - 0.5));
    const y = Math.floor(v);
    const fy = v - y;
    // Toward the sides one pixel of the picture covers several of the print: they are averaged.
    const reach = Math.min(14, aw / (TURN * wall.radius[i]! * Math.max(0.05, Math.cos(angle))));
    const taps = Math.max(1, Math.min(6, Math.round(reach)));
    let alpha = 0;
    let r = 0;
    let g = 0;
    let b = 0;
    for (let k = 0; k < taps; k += 1) {
      const u = (((along + ((k + 0.5) / taps - 0.5) * reach) % aw) + aw) % aw;
      const x = Math.floor(u);
      const fx = u - x;
      const next = (x + 1) % aw;
      for (let c = 0; c < 4; c += 1) {
        const p = ((c < 2 ? y : y + 1) * aw + (c % 2 ? next : x)) * 4;
        const share = (c % 2 ? fx : 1 - fx) * (c < 2 ? 1 - fy : fy) * dots[p + 3]!;
        alpha += share;
        r += share * dots[p]!;
        g += share * dots[p + 1]!;
        b += share * dots[p + 2]!;
      }
    }
    if (alpha <= 0) continue;
    out[at] = r / alpha;
    out[at + 1] = g / alpha;
    out[at + 2] = b / alpha;
    out[at + 3] = (alpha / taps) * wall.edge[i]!;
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
 * shows one printed front per turn, two, or the hills all the way; a bag ignores it.
 */
export function drawPrinted(
  canvas: HTMLCanvasElement,
  photo: CanvasImageSource,
  look: ProductLook,
  art: Artwork,
  turn: number,
  /** On a page of its own ground it stands on nothing: no dark under it, no likeness in the floor. */
  onFloor = true,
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
    const { left, right, top, bottom } = look.panel;
    on.imageSmoothingQuality = "high";
    // A little past the paper's edge, which then cuts it.
    on.drawImage(art.flat, left * w - 4, top * h, (right - left) * w + 8, (bottom - top) * h + 4);
  }
  soak(ctx, sheet, photo, look.surface);
  if (onFloor) stand(ctx, look);
}
