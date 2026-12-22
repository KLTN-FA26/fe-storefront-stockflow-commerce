import type gsap from "gsap";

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
export const PICTURE = { width: 1080, height: 1350, floor: 210 } as const;

/** While a cup turns its print is worked out at this share of the size: it is redrawn every frame, and not looked into. */
const QUICK = 0.5;

/** Every pixel of a cup's wall: where it is, how far round the wall, how far down it, and the wall's radius there. */
interface Wall {
  pixel: Int32Array;
  round: Float32Array;
  down: Float32Array;
  radius: Float32Array;
  /** 0 to 1 over the last pixel at the band's top and foot. */
  edge: Float32Array;
  /** The wall's height. */
  tall: number;
}
/** How far the print's rows sag toward the lens, at the wall's top and foot, in shares of the picture's height. */
const SAG = [0.024, 0.018] as const;
/** The print runs this far past the measured wall, in pixels; the photograph's own outline then cuts it. */
const OVER = 2;

function unroll(wall: Extract<ProductLook, { shape: "CUP" }>["wall"], share: number): Wall {
  const [w, h] = [PICTURE.width * share, PICTURE.height * share];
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
  for (let y = Math.floor(top) - 1; y < top + tall + SAG[0] * h + 1; y += 1)
    for (let x = 0; x < w; x += 1) {
      let t = (y - top) / tall;
      let across = 0;
      let half = 1;
      // The row a point belongs to sags by how far it faces the lens, which depends on the row: two rounds settle it.
      for (let pass = 0; pass < 3; pass += 1) {
        const { left, right } = at(t);
        half = (right - left) / 2 + OVER * share;
        across = (x + 0.5 - (left + right) / 2) / half;
        if (Math.abs(across) >= 1) break;
        const sag = (SAG[0] + (SAG[1] - SAG[0]) * t) * h * Math.sqrt(1 - across * across);
        t = (y + 0.5 - top - sag) / tall;
      }
      // How much of this pixel's height the band covers: its edges cross the rows at a slant.
      const cover = Math.min(1, t * tall + 0.5, (1 - t) * tall + 0.5);
      if (Math.abs(across) >= 1 || cover <= 0) continue;
      pixel.push(y * w + x);
      round.push(Math.asin(across));
      down.push(Math.max(0, Math.min(1, t)) * tall);
      radius.push(half);
      edge.push(cover);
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

/**
 * A print on a thing that is being given another. A cup takes the new one as it turns: a layer lies on the wall from
 * `from` on, in turns counted along the turning, over the layers before it. A bag, which has only its front to show,
 * takes it in `show` (0 to 1).
 */
export interface Layer {
  art: Artwork;
  from: number;
  show: number;
}
/** A stretch of the wall, in turns (a front's middle is at a quarter), picked out by dimming the rest by `by`. */
export interface Lit {
  from: number;
  to: number;
  by: number;
}

/** What a product's canvas shows: the prints on it, the turning, and the stretch of it picked out on its sheet. */
export interface Spin {
  layers: Layer[];
  turn: number;
  lit: Lit;
  /** What is turning or changing it, and how far that has come, 0 to 1. */
  run: gsap.core.Animation | null;
}

let sheet: HTMLCanvasElement | null = null;
let shade: HTMLCanvasElement | null = null;
let small: HTMLCanvasElement | null = null;
const walls = new Map<string, Wall>();

/** Lays the prints round the cup, `turn` turns on, on a clear sheet in the photograph's shape. */
function wrap(on: CanvasRenderingContext2D, wall: Wall, layers: readonly Layer[], turn: number) {
  const { width: w, height: h } = on.canvas;
  const image = on.createImageData(w, h);
  const out = image.data;
  const { width: aw, height: ah } = layers[0]!.art.flat;
  const later = layers.slice(1);
  const TURN = Math.PI * 2;
  for (let i = 0; i < wall.pixel.length; i += 1) {
    const at = wall.pixel[i]! * 4;
    const angle = wall.round[i]!;
    const place = 0.25 + angle / TURN + turn;
    let dots = layers[0]!.art.dots;
    for (const layer of later) if (place >= layer.from) dots = layer.art.dots;
    if (!dots) continue;
    const along = place * aw - 0.5;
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

/** The thing's outline on its photograph, filled: clear plastic is see-through inside it. */
const outlines = new Map<string, HTMLCanvasElement>();
function outlineOf(photo: CanvasImageSource, picture: string): HTMLCanvasElement {
  const known = outlines.get(picture);
  if (known) return known;
  const { width: w, height: h } = PICTURE;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;
  ctx.drawImage(photo, 0, 0, w, h);
  const image = ctx.getImageData(0, 0, w, h);
  for (let y = 0; y < h; y += 1) {
    const alpha = (x: number) => image.data[(y * w + x) * 4 + 3]!;
    let left = 0;
    let right = w - 1;
    while (left < right && alpha(left) < 128) left += 1;
    while (right > left && alpha(right) < 128) right -= 1;
    for (let x = left; x < right; x += 1) image.data[(y * w + x) * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  outlines.set(picture, canvas);
  return canvas;
}

/** Takes what is on `inked` into the photograph already drawn on `ctx`, as the product's material takes ink. */
function soak(
  ctx: CanvasRenderingContext2D,
  inked: HTMLCanvasElement,
  photo: CanvasImageSource,
  look: ProductLook,
) {
  const { width: w, height: h } = PICTURE;
  const { width: iw, height: ih } = inked;
  const on = inked.getContext("2d");
  if (!on) return;
  if (look.surface === "paper") {
    // The paper's own light on the ink, then only where the paper is: its soft edge stays the photograph's.
    on.globalCompositeOperation = "multiply";
    on.drawImage(photo, 0, 0, iw, ih);
    on.globalCompositeOperation = "source-over";
    ctx.globalCompositeOperation = "source-atop";
    ctx.drawImage(inked, 0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
    return;
  }
  // A film of ink on clear plastic: it covers what is behind, and the wall's own shine lies over it again.
  on.globalCompositeOperation = "source-atop";
  on.globalAlpha = 0.07;
  on.drawImage(photo, 0, 0, iw, ih);
  on.globalAlpha = 1;
  on.globalCompositeOperation = "destination-in";
  on.drawImage(outlineOf(photo, look.picture), 0, 0, iw, ih);
  on.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 0.95;
  ctx.drawImage(inked, 0, 0, w, h);
  ctx.globalAlpha = 1;
}

/** Dims the thing all but the stretch of its wall, or the front of a bag, that is pointed at. */
function pickOut(
  ctx: CanvasRenderingContext2D,
  look: ProductLook,
  wall: Wall | null,
  { from, to, by }: Lit,
  turn: number,
  /** The sheet the print was worked out on, whose size this takes. */
  like: HTMLCanvasElement,
) {
  const { width: w, height: h } = like;
  shade ??= document.createElement("canvas");
  shade.width = w;
  shade.height = h;
  const on = shade.getContext("2d");
  if (!on) return;
  const middle = (from + to) / 2;
  if (wall) {
    const image = on.createImageData(w, h);
    const middleRadius = (wall.radius[0]! + wall.radius.at(-1)!) / 2;
    for (let y = 3; y < image.data.length; y += 4) image.data[y] = 255;
    for (let i = 0; i < wall.pixel.length; i += 1) {
      let off = 0.25 + wall.round[i]! / (2 * Math.PI) + turn - middle;
      off -= Math.round(off);
      // Soft over a pixel or two, or the edge would be a staircase.
      // A frame of one width all the way down.
      const inside =
        (((to - from) / 2) * middleRadius - Math.abs(off) * wall.radius[i]!) * 2 * Math.PI + 0.5;
      image.data[wall.pixel[i]! * 4 + 3] =
        255 * (1 - Math.max(0, Math.min(1, inside)) * wall.edge[i]!);
    }
    on.putImageData(image, 0, 0);
  } else if (look.shape === "BAG") {
    const { left, right, top, bottom } = look.panel;
    on.fillStyle = "#000";
    on.fillRect(0, 0, w, h);
    if (middle < 0.5)
      on.clearRect(left * w - 4, top * h, (right - left) * w + 8, (bottom - top) * h);
  }
  ctx.globalAlpha = by;
  ctx.globalCompositeOperation = "source-atop";
  ctx.drawImage(shade, 0, 0, PICTURE.width, PICTURE.height);
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
}

/** How wide the likeness is drawn before it is laid down large: the fewer pixels, the duller the floor. */
const LIKENESS = 144;

/** Stands what is drawn on the floor: its likeness in the wet, then the dark where it touches the ground. */
function stand(ctx: CanvasRenderingContext2D, look: ProductLook) {
  const { width: w, height: h, floor } = PICTURE;
  const foot = look.foot * h;
  small ??= document.createElement("canvas");
  // Drawn small and laid down large: the floor is not a mirror.
  const [sw, sh] = [LIKENESS, (LIKENESS * floor) / w];
  small.width = sw;
  small.height = sh;
  const low = small.getContext("2d");
  if (!low) return;
  low.setTransform(sw / w, 0, 0, -sw / w, 0, 0);
  low.drawImage(ctx.canvas, 0, foot - floor, w, floor, 0, -floor, w, floor);
  low.setTransform(1, 0, 0, 1, 0, 0);
  low.globalCompositeOperation = "destination-in";
  const fade = low.createLinearGradient(0, 0, 0, sh);
  fade.addColorStop(0, "rgb(0 0 0 / 26%)");
  fade.addColorStop(0.35, "rgb(0 0 0 / 13%)");
  fade.addColorStop(1, "transparent");
  low.fillStyle = fade;
  low.fillRect(0, 0, sw, sh);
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
 * shows one printed front per turn, two, or the hills all the way; a bag ignores it. Given layers, it is being
 * changed from one print to the next.
 */
export function drawPrinted(
  canvas: HTMLCanvasElement,
  photo: CanvasImageSource,
  look: ProductLook,
  art: Artwork | readonly Layer[],
  turn: number,
  /** On a page of its own ground it stands on nothing: no dark under it, no likeness in the floor. */
  onFloor = true,
  lit?: Lit,
  /** It is moving: drawn for this frame only. */
  quick = false,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = PICTURE;
  const layers: readonly Layer[] = Array.isArray(art)
    ? (art as readonly Layer[])
    : [{ art: art as Artwork, from: 0, show: 1 }];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(photo, 0, 0, w, h);
  sheet ??= document.createElement("canvas");
  const share = quick && look.shape === "CUP" ? QUICK : 1;
  if (sheet.width !== w * share) {
    sheet.width = w * share;
    sheet.height = h * share;
  }
  const on = sheet.getContext("2d");
  if (!on || layers.length === 0) return;
  let wall: Wall | null = null;
  if (look.shape === "CUP") {
    const key = `${look.picture}|${share}`;
    wall = walls.get(key) ?? unroll(look.wall, share);
    walls.set(key, wall);
    wrap(on, wall, layers, turn);
  } else {
    on.clearRect(0, 0, w, h);
    const { left, right, top, bottom } = look.panel;
    on.imageSmoothingQuality = "high";
    layers.forEach((layer, index) => {
      // The print before it goes as it comes.
      const next = layers[index + 1]?.show ?? 0;
      on.globalAlpha = layer.show * (1 - next);
      on.globalCompositeOperation = index ? "lighter" : "source-over";
      // A little past the paper's edge, which then cuts it.
      on.drawImage(
        layer.art.flat,
        left * w - 6,
        top * h,
        (right - left) * w + 12,
        (bottom - top) * h + 6,
      );
    });
    on.globalAlpha = 1;
    on.globalCompositeOperation = "source-over";
  }
  soak(ctx, sheet, photo, look);
  if (lit && lit.by > 0.005) pickOut(ctx, look, wall, lit, turn, sheet);
  if (onFloor) stand(ctx, look);
}
