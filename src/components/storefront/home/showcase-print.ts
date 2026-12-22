import { DEFAULT_BADGE_TEXT } from "./cup-demo-artwork";
import type { PrintLayout } from "./data/print-facts";
import type { ProductLook } from "./data/product-looks";

/**
 * The print of the product showcase, drawn on the product's photograph and on its piece laid flat. One artwork per
 * layout - a mark on one side, the mark on both sides, a sleeve all the way round - is drawn once as a flat band
 * with a clear ground (where nothing is printed the material shows), then bent round a cup's wall in thin strips
 * or laid on a bag's panel, and taken into the material the way that material takes ink.
 */

const BAND_WIDTH = 1400;
const BAND_HEIGHT = 572;
const STRIPS = 150;
const FONT = "800 100px system-ui, sans-serif";

function fitText(ctx: CanvasRenderingContext2D, text: string, room: number, size: number) {
  ctx.font = FONT.replace("100px", `${Math.round(size)}px`);
  const width = ctx.measureText(text).width;
  if (width > room) ctx.font = FONT.replace("100px", `${Math.round((size * room) / width)}px`);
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
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  fitText(ctx, text, r * 1.42, r * 0.44);
  ctx.fillText(text, cx, cy + r * 0.02);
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
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  fitText(ctx, text, r * 1.42, r * 0.44);
  ctx.fillText(text, cx, cy + r * 0.02);
}

/**
 * The print band of one cup's wall: its height for `BAND_WIDTH` round the wall (a short wall takes a low band), and
 * how the wall narrows from the band's top to its foot, each over the middle's width.
 */
export function wallBand(wall: Extract<ProductLook, { shape: "CUP" }>["wall"]) {
  const top = wall.rightTop - wall.leftTop;
  const foot = wall.rightBottom - wall.leftBottom;
  const middle = (top + foot) / 2;
  // The picture is 4:5 and the band takes 0.8 of the wall. The last factor lets a mark that turns away from the lens
  // at its sides still read as round.
  const tall = (wall.bottom - wall.top) * 0.8 * 1.25;
  return {
    height: Math.round((BAND_WIDTH * tall * 1.128) / (Math.PI * middle)),
    taper: { top: (top * 0.9 + foot * 0.1) / middle, foot: (top * 0.1 + foot * 0.9) / middle },
  };
}

const STRAIGHT = { top: 1, foot: 1 };

/**
 * A cup's print band for a layout: once round the wall, the first mark a quarter of the way along. `height` sets the
 * band's shape, so that a round mark is round on what the band is laid on. The band goes round the wall by angle, and
 * the wall is wider at the rim than at the foot, so each row of a mark is narrowed by the wall's `taper` there:
 * without that a round mark comes out as an egg.
 */
export function drawBand(
  band: HTMLCanvasElement,
  layout: PrintLayout,
  ink: string,
  name: string,
  { height = BAND_HEIGHT, taper = STRAIGHT }: { height?: number; taper?: typeof STRAIGHT } = {},
) {
  band.width = BAND_WIDTH;
  band.height = height;
  const ctx = band.getContext("2d");
  const mark = document.createElement("canvas");
  const side = Math.round(height * 0.7);
  mark.width = side;
  mark.height = side;
  const on = mark.getContext("2d");
  if (!ctx || !on) return;
  const text = name.trim().toUpperCase() || DEFAULT_BADGE_TEXT;
  const wrapped = layout === "FULL_WRAP";
  ctx.clearRect(0, 0, BAND_WIDTH, height);
  if (wrapped) {
    ctx.fillStyle = ink;
    ctx.fillRect(0, height * 0.14, BAND_WIDTH, height * 0.72);
    on.fillStyle = ink;
    on.fillRect(0, 0, side, side);
    windowed(on, side / 2, side / 2, height * 0.27, ink, text);
  } else {
    disc(on, side / 2, side / 2, height * 0.33, ink, text);
  }
  const from = Math.round((height - side) / 2);
  for (const at of layout === "ONE_SIDE" ? [0.25] : [0.25, 0.75]) {
    for (let row = 0; row < side; row += 1) {
      const down = (from + row + 0.5) / height;
      const wide = side / (taper.top + (taper.foot - taper.top) * down);
      const x = BAND_WIDTH * at - wide / 2;
      ctx.clearRect(x, from + row, wide, 1);
      ctx.drawImage(mark, 0, row, side, 1, x, from + row, wide, 1);
    }
  }
}

/** A bag's face for a layout: the mark in the middle, or the whole face in ink with the mark left clear. */
export function drawFace(
  face: HTMLCanvasElement,
  layout: PrintLayout,
  ink: string,
  name: string,
  aspect: number,
  mark = true,
) {
  face.width = 800;
  face.height = Math.round(800 / aspect);
  const ctx = face.getContext("2d");
  if (!ctx) return;
  const text = name.trim().toUpperCase() || DEFAULT_BADGE_TEXT;
  const { width: w, height: h } = face;
  ctx.clearRect(0, 0, w, h);
  const r = Math.min(w, h) * 0.27;
  if (layout === "FULL_WRAP") {
    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, w, h);
    if (mark) windowed(ctx, w / 2, h / 2, r, ink, text);
  } else if (mark) {
    disc(ctx, w / 2, h / 2, r, ink, text);
  }
}

let sheet: HTMLCanvasElement | null = null;

/** Takes what is on `sheet` into the photograph already drawn on `ctx`, as the product's material takes ink. */
function soak(
  ctx: CanvasRenderingContext2D,
  inked: HTMLCanvasElement,
  photo: CanvasImageSource,
  surface: ProductLook["surface"],
  w: number,
  h: number,
) {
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
  ctx.globalAlpha = 0.92;
  ctx.drawImage(inked, 0, 0);
  ctx.globalAlpha = 0.34;
  ctx.drawImage(photo, 0, 0, w, h);
  ctx.globalAlpha = 1;
}

/**
 * Draws the product with its print. `turn` (in turns) carries a cup's band round its wall, so a slowly turning cup
 * shows one mark per turn, two, or the sleeve all the way; a bag ignores it.
 */
export function drawPrinted(
  canvas: HTMLCanvasElement,
  photo: CanvasImageSource,
  look: ProductLook,
  art: HTMLCanvasElement,
  turn: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(photo, 0, 0, w, h);
  sheet ??= document.createElement("canvas");
  if (sheet.width !== w || sheet.height !== h) {
    sheet.width = w;
    sheet.height = h;
  }
  const on = sheet.getContext("2d");
  if (!on) return;
  on.setTransform(1, 0, 0, 1, 0, 0);
  on.clearRect(0, 0, w, h);

  if (look.shape === "BAG") {
    const { left, right, top, bottom } = look.panel;
    on.drawImage(art, left * w, top * h, (right - left) * w, (bottom - top) * h);
    soak(ctx, sheet, photo, look.surface, w, h);
    return;
  }

  const wall = look.wall;
  // The band takes the middle of the wall; the wall's edges lean in with the cup's taper.
  const from = 0.1;
  const to = 0.9;
  const at = (t: number) => ({
    y: (wall.top + (wall.bottom - wall.top) * t) * h,
    centre:
      ((wall.leftTop +
        (wall.leftBottom - wall.leftTop) * t +
        wall.rightTop +
        (wall.rightBottom - wall.rightTop) * t) /
        2) *
      w,
    half:
      ((wall.rightTop +
        (wall.rightBottom - wall.rightTop) * t -
        wall.leftTop -
        (wall.leftBottom - wall.leftTop) * t) /
        2) *
      w,
  });
  const a = at(from);
  const b = at(to);
  const tall = b.y - a.y;
  const bow = 0.022 * h;
  for (let i = 0; i < STRIPS; i += 1) {
    const u0 = (i / STRIPS) * 2 - 1;
    const u1 = ((i + 1) / STRIPS) * 2 - 1;
    const angle0 = Math.asin(u0);
    const angle1 = Math.asin(u1);
    const along = 0.25 + turn + angle0 / (2 * Math.PI);
    const sx = (along - Math.floor(along)) * art.width;
    const sw = Math.max(1, ((angle1 - angle0) / (2 * Math.PI)) * art.width);
    const facing = Math.sqrt(Math.max(0, 1 - ((u0 + u1) / 2) ** 2));
    const x0 = a.centre + u0 * a.half;
    const lean = (b.centre + u0 * b.half - x0) / tall;
    on.setTransform(1, 0, lean, 1, x0 - lean * a.y, 0);
    on.drawImage(
      art,
      Math.min(sx, art.width - sw),
      0,
      sw,
      art.height,
      0,
      a.y + bow * facing,
      (u1 - u0) * a.half + 1,
      tall,
    );
  }
  on.setTransform(1, 0, 0, 1, 0, 0);
  soak(ctx, sheet, photo, look.surface, w, h);
}

const FLAT_WIDTH = 960;
const FLAT_HEIGHT = 420;

/**
 * The product's printable piece laid flat, with the same artwork: a slice of a ring for a tapered cup wall, one
 * rectangle per face for a bag (two narrow ones for the gussets when the print goes all the way round).
 */
export function drawFlat(
  canvas: HTMLCanvasElement,
  look: ProductLook,
  layout: PrintLayout,
  ink: string,
  name: string,
  /** Width over height of each face, when the print configuration stores them. */
  aspects: readonly number[] | null,
) {
  canvas.width = FLAT_WIDTH;
  canvas.height = FLAT_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, FLAT_WIDTH, FLAT_HEIGHT);
  const blend = look.surface === "paper" ? "multiply" : "source-over";
  const art = document.createElement("canvas");
  // A clear sheet has no colour of its own: on the dark panel it is read by the light it catches, a sheen across
  // it and a bright cut edge. Without them it is a grey slab.
  const clear = look.flat.startsWith("rgba");
  const sheen = () => {
    if (!clear) return;
    const light = ctx.createLinearGradient(0, 0, FLAT_WIDTH, FLAT_HEIGHT * 0.9);
    light.addColorStop(0, "rgba(255,255,255,0.2)");
    light.addColorStop(0.3, "rgba(255,255,255,0.03)");
    light.addColorStop(0.46, "rgba(255,255,255,0.2)");
    light.addColorStop(0.56, "rgba(255,255,255,0.02)");
    light.addColorStop(1, "rgba(255,255,255,0.12)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, FLAT_WIDTH, FLAT_HEIGHT);
  };
  const edge = clear ? "rgba(255,255,255,0.82)" : "rgba(255,255,255,0.5)";

  if (look.shape === "CUP") {
    const half = 0.36;
    const outer = (FLAT_WIDTH * 0.46) / Math.sin(half);
    const inner = outer * 0.74;
    const cx = FLAT_WIDTH / 2;
    const apex = 16 + outer;
    const deep = outer - inner;
    // The printed band's own proportions once it lies flat: its arc half way down, over its depth.
    const length = (outer - deep / 2) * half * 2;
    drawBand(art, layout, ink, name, {
      height: Math.round((BAND_WIDTH * deep * 0.8) / length),
    });
    const ring = (r1: number, r2: number, angle: number) => {
      ctx.beginPath();
      ctx.arc(cx, apex, r2, -Math.PI / 2 - angle, -Math.PI / 2 + angle);
      ctx.arc(cx, apex, r1, -Math.PI / 2 + angle, -Math.PI / 2 - angle, true);
      ctx.closePath();
    };
    ring(inner, outer, half);
    ctx.fillStyle = look.flat;
    ctx.fill();
    ctx.save();
    ctx.clip();
    sheen();
    // The band is bent on a sheet of its own and taken into the paper once: strips that overlap in the paper itself
    // would print their edges twice. It lies between the rim's and the foot's margins, as on the cup.
    const bent = document.createElement("canvas");
    bent.width = FLAT_WIDTH;
    bent.height = FLAT_HEIGHT;
    const on = bent.getContext("2d");
    const step = (half * 2) / STRIPS;
    for (let i = 0; on && i < STRIPS; i += 1) {
      on.save();
      on.translate(cx, apex);
      on.rotate(-half + (i + 0.5) * step);
      const wide = outer * step + 1.5;
      on.drawImage(
        art,
        (i / STRIPS) * art.width,
        0,
        art.width / STRIPS,
        art.height,
        -wide / 2,
        -outer + deep * 0.1,
        wide,
        deep * 0.8,
      );
      on.restore();
    }
    ctx.globalCompositeOperation = blend;
    ctx.drawImage(bent, 0, 0);
    ctx.restore();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.5;
    ring(inner, outer, half);
    ctx.stroke();
    return;
  }

  const faces = layout === "FULL_WRAP" ? 4 : layout === "TWO_SIDES" ? 2 : 1;
  const shapes = Array.from({ length: faces }, (_, index) => {
    const stored = aspects?.length === faces ? aspects[index] : undefined;
    return stored ?? (faces === 4 && index % 2 === 1 ? 0.36 : 0.84);
  });
  const gap = 18;
  const tall = Math.min(
    FLAT_HEIGHT - 32,
    (FLAT_WIDTH - 40 - gap * (faces - 1)) / shapes.reduce((sum, each) => sum + each, 0),
  );
  let x = (FLAT_WIDTH - shapes.reduce((sum, each) => sum + each * tall, 0) - gap * (faces - 1)) / 2;
  const y = (FLAT_HEIGHT - tall) / 2;
  shapes.forEach((aspect, index) => {
    const wide = aspect * tall;
    ctx.fillStyle = look.flat;
    ctx.fillRect(x, y, wide, tall);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, wide, tall);
    ctx.clip();
    sheen();
    ctx.restore();
    drawFace(art, layout, ink, name, aspect, !(faces === 4 && index % 2 === 1));
    ctx.globalCompositeOperation = blend;
    ctx.drawImage(art, x, y, wide, tall);
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, wide, tall);
    x += wide + gap;
  });
}
