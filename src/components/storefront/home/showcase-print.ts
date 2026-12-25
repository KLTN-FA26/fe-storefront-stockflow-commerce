import { drawArtwork } from "./cup-demo-artwork";
import type { PrintLayout } from "./data/print-facts";
import type { ProductLook } from "./data/product-looks";

/**
 * The print of a product, drawn on its photograph without WebGL; `content/product-gl` draws the same picture faster and
 * at any size. A cup's print is worked out the way a printer lays it on: every point of the photographed wall is looked
 * up on the wall unrolled, so the hills run round the cup's own surface, bend away with it at the sides and never pass
 * its edge. A bag's lies flat on its panel. The ink is then taken into the material the way that material takes it, and
 * the thing is stood on the floor: the dark under its foot and its likeness in the wet concrete.
 */

/** The photograph as drawn, and the strip of floor under it that is drawn with it, in canvas pixels. */
export const PICTURE = { width: 1080, height: 1350, floor: 210 } as const;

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
type CupLook = Extract<ProductLook, { shape: "CUP" }>;
export const sagOf = ({ sag }: Pick<CupLook, "sag">): readonly [number, number] => sag ?? SAG;
/** The print runs this far past the measured wall, in pixels; the photograph's own outline then cuts it. */
const OVER = 2;

function unroll(look: CupLook): Wall {
  const { width: w, height: h } = PICTURE;
  const { wall } = look;
  const sags = sagOf(look);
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
  for (let y = Math.floor(top) - 1; y < top + tall + Math.max(...sags) * h + 1; y += 1)
    for (let x = 0; x < w; x += 1) {
      let t = (y - top) / tall;
      let across = 0;
      let half = 1;
      // The row a point belongs to sags by how far it faces the lens, which depends on the row: two rounds settle it.
      for (let pass = 0; pass < 3; pass += 1) {
        const { left, right } = at(t);
        half = (right - left) / 2 + OVER;
        across = (x + 0.5 - (left + right) / 2) / half;
        if (Math.abs(across) >= 1) break;
        const sag = (sags[0] + (sags[1] - sags[0]) * t) * h * Math.sqrt(1 - across * across);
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
}

/** How long a cup's wall is drawn, once round, in pixels. */
const ROUND = 1500;

/** The print of a product in a layout; `fine` times as large as it is mostly looked at. */
export function artworkOf(
  look: ProductLook,
  layout: PrintLayout,
  ink: string,
  name: string,
  fine = 1,
): Artwork {
  const { width: w, height: h } = PICTURE;
  const flat = document.createElement("canvas");
  const print = {
    sides: SIDES[layout],
    clear: look.surface === "plastic",
    ...(look.shape === "CUP" && look.taper ? { taper: look.taper } : undefined),
  };
  if (look.shape === "BAG") {
    const { left, right, top, bottom } = look.panel;
    flat.width = Math.round((right - left) * w * 2 * Math.max(1, fine / 2));
    flat.height = Math.round((flat.width * (bottom - top) * h) / ((right - left) * w));
  } else {
    const { wall } = look;
    const middle = (wall.rightTop - wall.leftTop + wall.rightBottom - wall.leftBottom) / 4;
    flat.width = Math.round(ROUND * fine);
    flat.height = Math.round(
      (flat.width * (wall.bottom - wall.top) * h) / (2 * Math.PI * middle * w),
    );
  }
  drawArtwork(flat, ink, name, print);
  return { flat };
}

let sheet: HTMLCanvasElement | null = null;
let small: HTMLCanvasElement | null = null;
const walls = new Map<string, Wall>();

/** Lays the print round the cup, on a clear sheet in the photograph's shape. */
function wrap(on: CanvasRenderingContext2D, wall: Wall, flat: HTMLCanvasElement) {
  const { width: w, height: h } = on.canvas;
  const image = on.createImageData(w, h);
  const out = image.data;
  const { width: aw, height: ah } = flat;
  const dots = flat.getContext("2d")?.getImageData(0, 0, aw, ah).data;
  if (!dots) return;
  const TURN = Math.PI * 2;
  for (let i = 0; i < wall.pixel.length; i += 1) {
    const at = wall.pixel[i]! * 4;
    const angle = wall.round[i]!;
    const place = 0.25 + angle / TURN;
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
  const on = inked.getContext("2d");
  if (!on) return;
  if (look.surface === "paper") {
    // The paper's own light on the ink, then only where the paper is: its soft edge stays the photograph's.
    on.globalCompositeOperation = "multiply";
    on.drawImage(photo, 0, 0, w, h);
    on.globalCompositeOperation = "source-over";
    ctx.globalCompositeOperation = "source-atop";
    ctx.drawImage(inked, 0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
    return;
  }
  // A film of ink on clear plastic: it covers what is behind, and the wall's own shine lies over it again.
  on.globalCompositeOperation = "source-atop";
  on.globalAlpha = 0.07;
  on.drawImage(photo, 0, 0, w, h);
  on.globalAlpha = 1;
  on.globalCompositeOperation = "destination-in";
  on.drawImage(outlineOf(photo, look.picture), 0, 0, w, h);
  on.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 0.95;
  ctx.drawImage(inked, 0, 0, w, h);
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

/** Draws the product with its print, at the size of `PICTURE` with its strip of floor. */
export function drawPrinted(
  canvas: HTMLCanvasElement,
  photo: CanvasImageSource,
  look: ProductLook,
  { flat }: Artwork,
  /** On a page of its own ground it stands on nothing: no dark under it, no likeness in the floor. */
  onFloor = true,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = PICTURE;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(photo, 0, 0, w, h);
  if (!sheet) {
    sheet = document.createElement("canvas");
    sheet.width = w;
    sheet.height = h;
  }
  const on = sheet.getContext("2d");
  if (!on) return;
  if (look.shape === "CUP") {
    const wall = walls.get(look.picture) ?? unroll(look);
    walls.set(look.picture, wall);
    wrap(on, wall, flat);
  } else {
    on.clearRect(0, 0, w, h);
    const { left, right, top, bottom } = look.panel;
    on.imageSmoothingQuality = "high";
    // A little past the paper's edge, which then cuts it.
    on.drawImage(flat, left * w - 6, top * h, (right - left) * w + 12, (bottom - top) * h + 6);
  }
  soak(ctx, sheet, photo, look);
  if (onFloor) stand(ctx, look);
}
